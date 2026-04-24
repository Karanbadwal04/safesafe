import { useState } from "react";
import { api, getSessionId } from "../lib/api";
import { toast } from "sonner";
import { Loader2, Mail, MessageSquare, Sparkles } from "lucide-react";
import VerdictBadge from "../components/VerdictBadge";

const SAMPLES = [
  {
    label: "Fake bank alert",
    channel: "sms",
    text: "CHASE ALERT: Unusual login detected on your account. Verify now to avoid suspension: http://chase-verify.secure-login.top/auth?u=8273",
  },
  {
    label: "Prize scam",
    channel: "email",
    text: "Dear winner, You have been selected to receive a $750 Amazon Gift Card. Click here to claim within 24 hours: http://amaz0n-rewards.click/claim?id=77",
  },
  {
    label: "Legit receipt",
    channel: "email",
    text: "Thanks for your order #A-2451. Your purchase of 1 item will ship by Friday. View your order at your account page on your usual retailer.",
  },
];

export default function PhishingAnalyzer() {
  const [content, setContent] = useState("");
  const [channel, setChannel] = useState("email");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const analyze = async () => {
    if (!content.trim()) {
      toast.error("Paste a message first.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post("/analyze/phishing", {
        session_id: getSessionId(),
        content,
        channel,
      });
      setResult(data);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const highlightedContent = () => {
    if (!result?.result?.red_flags?.length) return content;
    let parts = [content];
    result.result.red_flags.forEach(({ phrase }) => {
      if (!phrase) return;
      parts = parts.flatMap((p) => {
        if (typeof p !== "string") return [p];
        const idx = p.toLowerCase().indexOf(phrase.toLowerCase());
        if (idx === -1) return [p];
        return [
          p.slice(0, idx),
          <mark key={phrase + idx} className="bg-red-100 text-red-900 border-b-2 border-red-500 px-0.5">
            {p.slice(idx, idx + phrase.length)}
          </mark>,
          p.slice(idx + phrase.length),
        ];
      });
    });
    return parts;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-0 border border-slate-200" data-testid="phishing-page">
      <div className="p-6 lg:p-8 border-b xl:border-b-0 xl:border-r border-slate-200">
        <div className="label-xs mb-3">Input · Paste a suspicious message</div>
        <div className="flex gap-0 mb-4 border border-slate-200">
          {[
            { v: "email", Icon: Mail, label: "Email" },
            { v: "sms", Icon: MessageSquare, label: "SMS" },
          ].map(({ v, Icon, label }) => (
            <button
              key={v}
              onClick={() => setChannel(v)}
              data-testid={`channel-${v}`}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold tracking-wide transition-colors ${
                channel === v ? "bg-slate-900 text-white" : "bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        <textarea
          data-testid="phishing-input"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste the email or SMS content here…"
          className="w-full min-h-[260px] p-4 border border-slate-200 font-mono text-sm focus:outline-none focus:border-slate-900 resize-y"
        />

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="label-xs mr-1">Try:</span>
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              onClick={() => {
                setContent(s.text);
                setChannel(s.channel);
              }}
              className="text-xs border border-slate-200 px-2 py-1 hover:border-slate-900 font-medium"
              data-testid={`sample-${s.label.replace(/\s+/g, "-").toLowerCase()}`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <button
          onClick={analyze}
          disabled={loading}
          data-testid="analyze-phishing-btn"
          className="mt-6 w-full flex items-center justify-center gap-2 bg-slate-900 text-white py-3.5 font-bold tracking-[0.15em] text-sm uppercase hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {loading ? "Analyzing…" : "Analyze Message"}
        </button>
      </div>

      <div className="p-6 lg:p-8 bg-slate-50 min-h-[400px]" data-testid="phishing-result">
        <div className="label-xs mb-3">Verdict</div>
        {!result && !loading && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center border border-dashed border-slate-300 p-10">
            <div className="w-14 h-14 bg-white border border-slate-200 flex items-center justify-center mb-4">
              <Mail className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-sm text-slate-500 max-w-xs">
              Paste a message and we'll break down every red flag.
            </p>
          </div>
        )}

        {loading && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
            <p className="mt-3 text-sm text-slate-500 font-mono">Scanning for threats…</p>
          </div>
        )}

        {result && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <VerdictBadge verdict={result.verdict} score={result.risk_score} size="lg" testid="phishing-verdict-badge" />
              <div className="text-xs font-mono text-slate-500">
                {result.result?.likely_scam_type || "Type unknown"}
              </div>
            </div>

            <div>
              <div className="label-xs mb-2">Summary</div>
              <p className="text-sm leading-relaxed text-slate-800" data-testid="phishing-explanation">
                {result.result?.explanation || "No summary available."}
              </p>
            </div>

            <div>
              <div className="label-xs mb-2">Annotated Message</div>
              <div className="bg-white border border-slate-200 p-4 font-mono text-xs whitespace-pre-wrap leading-relaxed">
                {highlightedContent()}
              </div>
            </div>

            {result.result?.red_flags?.length > 0 && (
              <div>
                <div className="label-xs mb-2">Red Flags · {result.result.red_flags.length}</div>
                <ul className="space-y-2" data-testid="red-flags-list">
                  {result.result.red_flags.map((f, i) => (
                    <li key={i} className="border-l-4 border-red-500 bg-white pl-4 py-2 pr-3">
                      <div className="font-mono text-xs text-red-700 mb-1">"{f.phrase}"</div>
                      <div className="text-xs text-slate-700">{f.reason}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.result?.recommended_actions?.length > 0 && (
              <div>
                <div className="label-xs mb-2">What to do next</div>
                <ol className="list-decimal list-inside text-sm text-slate-800 space-y-1.5">
                  {result.result.recommended_actions.map((a, i) => (
                    <li key={i} className="leading-relaxed">{a}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
