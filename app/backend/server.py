from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import json
import math
import logging
import uuid
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, Dict, Any
from datetime import datetime, timezone

try:
    from emergentintegrations.llm.chat import LlmChat, UserMessage  # type: ignore[reportMissingImports]
except Exception:  # optional dependency in local/dev environments
    LlmChat = None
    UserMessage = None


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]
IN_MEMORY_SCANS: list[dict] = []

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

app = FastAPI(title="SafeSight — Cyber Safety Toolkit")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


# ---------------- Models ----------------
def now_iso():
    return datetime.now(timezone.utc).isoformat()


class ScanRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    tool: str  # phishing | password | url | wifi
    summary: str
    verdict: str  # safe | warning | danger | info
    score: Optional[int] = None
    details: Dict[str, Any] = Field(default_factory=dict)
    created_at: str = Field(default_factory=now_iso)


class PhishingRequest(BaseModel):
    session_id: str
    content: str
    channel: str = "email"  # email | sms


class UrlRequest(BaseModel):
    session_id: str
    url: str


class PasswordRequest(BaseModel):
    session_id: Optional[str] = None
    password: str


class WifiRequest(BaseModel):
    session_id: str
    answers: Dict[str, Any]


# ---------------- Utility: verdict mapping ----------------
def verdict_from_risk(risk: int) -> str:
    if risk >= 70:
        return "danger"
    if risk >= 40:
        return "warning"
    return "safe"


async def save_scan(scan: ScanRecord):
    doc = scan.model_dump()
    try:
        await db.scans.insert_one(doc)
    except Exception:
        logger.exception("Mongo insert failed; using in-memory fallback")
        IN_MEMORY_SCANS.append(doc)


# ---------------- LLM Helper ----------------
async def llm_json(system: str, user_text: str, default_payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    if not EMERGENT_LLM_KEY or LlmChat is None or UserMessage is None:
        return default_payload or {}

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=str(uuid.uuid4()),
        system_message=system,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    try:
        reply = await chat.send_message(UserMessage(text=user_text))
    except Exception:
        logger.exception("LLM call failed")
        return default_payload or {}

    # Extract JSON block
    text = reply.strip()
    m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    payload = m.group(1) if m else None
    if not payload:
        m2 = re.search(r"(\{.*\})", text, re.DOTALL)
        payload = m2.group(1) if m2 else text

    try:
        return json.loads(payload)
    except Exception:
        logger.warning("LLM returned non-JSON: %s", text[:500])
        return default_payload or {"raw": text}


# ---------------- Phishing Analyzer ----------------
PHISHING_SYSTEM = """You are a senior cybersecurity analyst specializing in phishing, smishing, and social engineering.
Analyze the given email or SMS message and respond ONLY with strict JSON (no prose, no fences) matching:
{
  "risk_score": <int 0-100>,
  "verdict": "<one of: safe | suspicious | phishing>",
  "confidence": <int 0-100>,
  "red_flags": [
    {"phrase": "<exact text from input>", "reason": "<why it's suspicious>"}
  ],
  "explanation": "<2-4 sentence plain-English summary a non-technical user can understand>",
  "recommended_actions": ["<actionable tip>", ...],
  "likely_scam_type": "<e.g., Bank impersonation, Package delivery, Prize/lottery, Credential harvest, Tech support, Crypto, Other>"
}
Rules:
- Be conservative; if legitimate corporate language with no suspicious indicators, risk_score should be <30.
- red_flags must quote exact substrings from the input (or leave empty).
- Max 6 red_flags, max 5 recommended_actions.
- Output ONLY the JSON object.
"""


@api_router.post("/analyze/phishing")
async def analyze_phishing(req: PhishingRequest):
    if not req.content.strip():
        raise HTTPException(status_code=400, detail="content is required")

    user_text = f"Channel: {req.channel}\n\nMessage:\n---\n{req.content}\n---"
    fallback = {
        "risk_score": 50,
        "verdict": "suspicious",
        "confidence": 0,
        "red_flags": [],
        "explanation": "AI analysis is unavailable. Configure EMERGENT_LLM_KEY to enable detailed phishing detection.",
        "recommended_actions": [
            "Do not click links or open attachments from unexpected messages.",
            "Verify the sender using an official website or phone number.",
        ],
        "likely_scam_type": "Unknown",
    }
    result = await llm_json(PHISHING_SYSTEM, user_text, default_payload=fallback)

    risk = int(result.get("risk_score", 50)) if isinstance(result.get("risk_score"), (int, float)) else 50
    verdict = verdict_from_risk(risk)
    scan = ScanRecord(
        session_id=req.session_id,
        tool="phishing",
        summary=(result.get("likely_scam_type") or "Phishing check"),
        verdict=verdict,
        score=risk,
        details=result,
    )
    await save_scan(scan)
    return {"scan_id": scan.id, "verdict": verdict, "risk_score": risk, "result": result}


# ---------------- URL Safety ----------------
URL_SYSTEM = """You are a cybersecurity analyst. Given a URL (and any optional context), identify phishing/malware indicators.
Respond ONLY with strict JSON:
{
  "risk_score": <int 0-100>,
  "verdict": "<safe | suspicious | malicious>",
  "signals": [
    {"type": "<domain|path|brand-impersonation|tld|obfuscation|typosquat|shortener|credentials-in-url|punycode|http-only|other>",
     "detail": "<short explanation>"}
  ],
  "hosting_hints": "<brief note about TLD/hosting pattern if relevant>",
  "explanation": "<2-4 sentences a non-technical user can understand>",
  "recommended_actions": ["<actionable tip>", ...]
}
Rules:
- Base the analysis only on the URL text itself (do not fabricate live lookups).
- Flag common patterns: lookalike domains (paypa1, g00gle), suspicious TLDs (.zip, .top), shorteners (bit.ly, t.co), credentials in URL, punycode (xn--).
- Output ONLY the JSON object.
"""


URL_RE = re.compile(r"^(https?://)?([\w\-\.]+)(:\d+)?(/.*)?$", re.IGNORECASE)


def local_url_heuristics(url: str) -> Dict[str, Any]:
    url_l = url.strip()
    signals = []
    score = 0
    lower = url_l.lower()

    if not lower.startswith("https://"):
        signals.append({"type": "http-only", "detail": "URL is not using HTTPS."})
        score += 15

    suspicious_tlds = [".zip", ".mov", ".top", ".xyz", ".click", ".country", ".gq", ".cf", ".ml", ".tk"]
    for t in suspicious_tlds:
        if t in lower.split("/")[0]:
            signals.append({"type": "tld", "detail": f"Suspicious TLD: {t}"})
            score += 20
            break

    shorteners = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "ow.ly", "buff.ly"]
    for s in shorteners:
        if s in lower:
            signals.append({"type": "shortener", "detail": f"URL shortener detected ({s})."})
            score += 10
            break

    if "@" in url_l.split("//")[-1].split("/")[0]:
        signals.append({"type": "credentials-in-url", "detail": "Credentials embedded in URL (user@host)."})
        score += 25

    if "xn--" in lower:
        signals.append({"type": "punycode", "detail": "Punycode detected — potential homograph attack."})
        score += 25

    return {"local_score": min(score, 100), "signals": signals}


@api_router.post("/analyze/url")
async def analyze_url(req: UrlRequest):
    url = req.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="url is required")
    if not URL_RE.match(url.replace(" ", "")):
        raise HTTPException(status_code=400, detail="Invalid URL format")

    local = local_url_heuristics(url)
    fallback = {
        "risk_score": local["local_score"],
        "verdict": "suspicious" if local["local_score"] >= 40 else "safe",
        "signals": [],
        "hosting_hints": "",
        "explanation": "AI URL analysis is unavailable. Showing local heuristic checks only.",
        "recommended_actions": [
            "Double-check domain spelling before opening the link.",
            "Avoid entering passwords unless the destination is trusted.",
        ],
    }
    result = await llm_json(URL_SYSTEM, f"URL: {url}", default_payload=fallback)

    llm_risk = int(result.get("risk_score", 0)) if isinstance(result.get("risk_score"), (int, float)) else 0
    combined = min(100, int(0.7 * llm_risk + 0.3 * local["local_score"]))
    verdict = verdict_from_risk(combined)

    signals = list(result.get("signals", [])) + local["signals"]
    result["signals"] = signals
    result["risk_score"] = combined

    scan = ScanRecord(
        session_id=req.session_id,
        tool="url",
        summary=url[:120],
        verdict=verdict,
        score=combined,
        details=result,
    )
    await save_scan(scan)
    return {"scan_id": scan.id, "verdict": verdict, "risk_score": combined, "result": result}


# ---------------- Password Checker ----------------
COMMON_PASSWORDS = {
    "password", "123456", "123456789", "qwerty", "abc123", "111111", "1234567",
    "letmein", "admin", "welcome", "monkey", "dragon", "iloveyou", "sunshine",
    "football", "12345678", "princess", "qwerty123", "password1", "passw0rd",
}


def password_entropy(pwd: str) -> float:
    pool = 0
    if re.search(r"[a-z]", pwd):
        pool += 26
    if re.search(r"[A-Z]", pwd):
        pool += 26
    if re.search(r"\d", pwd):
        pool += 10
    if re.search(r"[^A-Za-z0-9]", pwd):
        pool += 33
    if pool == 0:
        return 0.0
    return len(pwd) * math.log2(pool)


def format_crack_time(seconds: float) -> str:
    if seconds < 1:
        return "instantly"
    units = [("year", 365 * 24 * 3600), ("day", 24 * 3600), ("hour", 3600), ("minute", 60), ("second", 1)]
    for name, secs in units:
        if seconds >= secs:
            val = seconds / secs
            if val >= 1000000000:
                return f"{val:,.0f} {name}s (effectively forever)"
            if val >= 1000:
                return f"{val:,.0f} {name}s"
            return f"{val:.1f} {name}s"
    return "instantly"


def score_password(pwd: str) -> Dict[str, Any]:
    issues = []
    tips = []
    length = len(pwd)

    if length < 8:
        issues.append("Too short (fewer than 8 characters)")
    if not re.search(r"[a-z]", pwd):
        issues.append("No lowercase letters")
    if not re.search(r"[A-Z]", pwd):
        issues.append("No uppercase letters")
    if not re.search(r"\d", pwd):
        issues.append("No digits")
    if not re.search(r"[^A-Za-z0-9]", pwd):
        issues.append("No symbols")
    if pwd.lower() in COMMON_PASSWORDS:
        issues.append("Found in common-password list")
    if re.search(r"(.)\1{2,}", pwd):
        issues.append("Contains 3+ repeated characters")
    if re.search(r"(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf)", pwd.lower()):
        issues.append("Contains a common sequence (e.g. 1234, qwer, abcd)")

    entropy = password_entropy(pwd)
    guesses = 2 ** entropy
    crack_seconds = guesses / 1e10

    if length == 0:
        score = 0
    else:
        score = min(100, int(entropy * 1.6))
        if pwd.lower() in COMMON_PASSWORDS:
            score = min(score, 10)
        if length < 6:
            score = min(score, 15)

    if score < 30:
        label = "Very Weak"
    elif score < 50:
        label = "Weak"
    elif score < 70:
        label = "Fair"
    elif score < 85:
        label = "Strong"
    else:
        label = "Excellent"

    if length < 12:
        tips.append("Use at least 12–16 characters.")
    if not re.search(r"[^A-Za-z0-9]", pwd):
        tips.append("Add symbols (!@#$%^&*) for extra strength.")
    if not (re.search(r"[A-Z]", pwd) and re.search(r"[a-z]", pwd)):
        tips.append("Mix UPPER and lower case letters.")
    if pwd.lower() in COMMON_PASSWORDS:
        tips.append("Avoid any password that appears on common-password lists.")
    if not tips:
        tips.append("Great — consider using a password manager to store this securely.")

    return {
        "score": score,
        "label": label,
        "entropy_bits": round(entropy, 1),
        "length": length,
        "crack_time_offline": format_crack_time(crack_seconds),
        "crack_time_online_throttled": format_crack_time(guesses / 100),
        "issues": issues,
        "tips": tips,
        "checks": {
            "lowercase": bool(re.search(r"[a-z]", pwd)),
            "uppercase": bool(re.search(r"[A-Z]", pwd)),
            "digits": bool(re.search(r"\d", pwd)),
            "symbols": bool(re.search(r"[^A-Za-z0-9]", pwd)),
            "length_12": length >= 12,
            "no_common": pwd.lower() not in COMMON_PASSWORDS and length > 0,
        },
    }


@api_router.post("/analyze/password")
async def analyze_password(req: PasswordRequest):
    result = score_password(req.password)
    if req.session_id:
        verdict = "safe" if result["score"] >= 70 else ("warning" if result["score"] >= 40 else "danger")
        scan = ScanRecord(
            session_id=req.session_id,
            tool="password",
            summary=f"Password: {result['label']} ({result['score']}/100)",
            verdict=verdict,
            score=result["score"],
            details={k: v for k, v in result.items() if k != "password"},
        )
        await save_scan(scan)
    return result


# ---------------- WiFi Safety ----------------
WIFI_QUESTIONS = [
    {"id": "encryption", "label": "What encryption does your WiFi use?",
     "options": [{"value": "wpa3", "label": "WPA3", "score": 30},
                 {"value": "wpa2", "label": "WPA2", "score": 22},
                 {"value": "wpa", "label": "WPA", "score": 8},
                 {"value": "wep", "label": "WEP", "score": 2},
                 {"value": "open", "label": "Open / None", "score": 0},
                 {"value": "unknown", "label": "I don't know", "score": 10}]},
    {"id": "password_strength", "label": "How strong is your WiFi password?",
     "options": [{"value": "long_unique", "label": "16+ random chars, unique", "score": 20},
                 {"value": "medium", "label": "12+ chars, mixed", "score": 14},
                 {"value": "short", "label": "Under 12 chars", "score": 6},
                 {"value": "default", "label": "Default from router sticker", "score": 3}]},
    {"id": "default_admin", "label": "Did you change the router admin login from default?",
     "options": [{"value": "yes", "label": "Yes", "score": 15},
                 {"value": "no", "label": "No", "score": 0},
                 {"value": "unknown", "label": "Not sure", "score": 5}]},
    {"id": "firmware", "label": "Is your router firmware up to date?",
     "options": [{"value": "auto", "label": "Auto-updates enabled", "score": 15},
                 {"value": "recent", "label": "Updated in last 6 months", "score": 10},
                 {"value": "old", "label": "Over a year ago", "score": 3},
                 {"value": "unknown", "label": "Not sure", "score": 4}]},
    {"id": "wps", "label": "Is WPS (push-button pairing) disabled?",
     "options": [{"value": "disabled", "label": "Disabled", "score": 10},
                 {"value": "enabled", "label": "Enabled", "score": 2},
                 {"value": "unknown", "label": "Not sure", "score": 4}]},
    {"id": "guest_network", "label": "Do you isolate IoT/guests on a separate network?",
     "options": [{"value": "yes", "label": "Yes, separate SSID/VLAN", "score": 10},
                 {"value": "no", "label": "Everything on one network", "score": 3},
                 {"value": "none", "label": "No IoT/guests", "score": 8}]},
]


@api_router.get("/wifi/questions")
async def wifi_questions():
    return {"questions": WIFI_QUESTIONS}


@api_router.post("/analyze/wifi")
async def analyze_wifi(req: WifiRequest):
    score = 0
    max_score = sum(max(o["score"] for o in q["options"]) for q in WIFI_QUESTIONS)
    risks = []
    wins = []
    for q in WIFI_QUESTIONS:
        ans = req.answers.get(q["id"])
        chosen = next((o for o in q["options"] if o["value"] == ans), None)
        if not chosen:
            continue
        score += chosen["score"]
        max_q = max(o["score"] for o in q["options"])
        if chosen["score"] <= max_q * 0.3:
            risks.append(f"{q['label']} — {chosen['label']}")
        elif chosen["score"] >= max_q * 0.8:
            wins.append(f"{q['label']} — {chosen['label']}")

    pct = round((score / max_score) * 100) if max_score else 0
    if pct >= 80:
        verdict, label = "safe", "Hardened"
    elif pct >= 55:
        verdict, label = "warning", "Decent"
    else:
        verdict, label = "danger", "At Risk"

    recommendations = []
    if "encryption" in req.answers and req.answers["encryption"] in ("wep", "open", "wpa"):
        recommendations.append("Upgrade your router to use WPA2 (at minimum) or WPA3.")
    if req.answers.get("default_admin") in ("no", "unknown"):
        recommendations.append("Change the router admin username & password from the factory default.")
    if req.answers.get("wps") == "enabled":
        recommendations.append("Disable WPS — it weakens your network to brute-force attacks.")
    if req.answers.get("firmware") in ("old", "unknown"):
        recommendations.append("Install the latest firmware update from the router admin panel.")
    if req.answers.get("password_strength") in ("short", "default"):
        recommendations.append("Set a 16+ character unique WiFi passphrase.")
    if not recommendations:
        recommendations.append("Looking solid — review settings every 6 months.")

    details = {
        "percent": pct,
        "label": label,
        "score_raw": score,
        "score_max": max_score,
        "risks": risks,
        "wins": wins,
        "recommendations": recommendations,
    }
    scan = ScanRecord(
        session_id=req.session_id,
        tool="wifi",
        summary=f"WiFi Safety: {label} ({pct}%)",
        verdict=verdict,
        score=pct,
        details=details,
    )
    await save_scan(scan)
    return {"scan_id": scan.id, "verdict": verdict, **details}


# ---------------- Scans history ----------------
@api_router.get("/scans")
async def list_scans(session_id: str, limit: int = 25):
    try:
        cursor = db.scans.find({"session_id": session_id}, {"_id": 0}).sort("created_at", -1).limit(limit)
        items = await cursor.to_list(length=limit)
    except Exception:
        logger.exception("Mongo query failed; using in-memory fallback")
        items = [x for x in IN_MEMORY_SCANS if x.get("session_id") == session_id]
        items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        items = items[:limit]
    return {"items": items}


@api_router.get("/scans/stats")
async def scans_stats(session_id: str):
    try:
        items = await db.scans.find({"session_id": session_id}, {"_id": 0}).to_list(length=500)
    except Exception:
        logger.exception("Mongo stats query failed; using in-memory fallback")
        items = [x for x in IN_MEMORY_SCANS if x.get("session_id") == session_id][:500]
    total = len(items)
    counts = {"phishing": 0, "password": 0, "url": 0, "wifi": 0}
    verdicts = {"safe": 0, "warning": 0, "danger": 0, "info": 0}
    for it in items:
        counts[it.get("tool", "info")] = counts.get(it.get("tool", "info"), 0) + 1
        verdicts[it.get("verdict", "info")] = verdicts.get(it.get("verdict", "info"), 0) + 1
    return {"total": total, "by_tool": counts, "by_verdict": verdicts}


@api_router.get("/")
async def root():
    return {"service": "SafeSight Cyber Safety Toolkit", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
