import { useEffect, useState, useMemo } from "react";
import { api, getSessionId } from "../lib/api";
import { Eye, EyeOff, Check, X, KeyRound } from "lucide-react";

function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

const CHECKS = [
  { key: "length_12", label: "12+ characters" },
  { key: "uppercase", label: "UPPERCASE letter" },
  { key: "lowercase", label: "lowercase letter" },
  { key: "digits", label: "Number (0–9)" },
  { key: "symbols", label: "Symbol (!@#$…)" },
  { key: "no_common", label: "Not on common-password list" },
];

const SCORE_COLOR = (s) => {
  if (s < 30) return "bg-red-600";
  if (s < 50) return "bg-amber-500";
  if (s < 70) return "bg-yellow-400";
  if (s < 85) return "bg-emerald-500";
  return "bg-emerald-600";
};

export default function PasswordChecker() {
  const [pwd, setPwd] = useState("");
  const [show, setShow] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

  const checkPassword = useMemo(
    () =>
      debounce(async (password, saveIt) => {
        if (!password) {
          setResult(null);
          return;
        }
        setLoading(true);
        try {
          const { data } = await api.post("/analyze/password", {
            password,
            session_id: saveIt ? getSessionId() : undefined,
          });
          setResult(data);
        } finally {
          setLoading(false);
        }
      }, 280),
    []
  );

  useEffect(() => {
    checkPassword(pwd, false);
  }, [pwd, checkPassword]);

  const saveToHistory = async () => {
    if (!pwd) return;
    setSavedOnce(true);
    await api.post("/analyze/password", { password: pwd, session_id: getSessionId() });
  };

  const segments = 5;
  const filledSegments = result ? Math.ceil((result.score / 100) * segments) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-0 border border-slate-200" data-testid="password-page">
      <div className="p-6 lg:p-8 border-b lg:border-b-0 lg:border-r border-slate-200">
        <div className="label-xs mb-3">Input · Type or paste a password</div>

        <div className="relative">
          <input
            type={show ? "text" : "password"}
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            placeholder="Start typing…"
            data-testid="password-input"
            className="w-full px-4 py-4 pr-12 border border-slate-200 font-mono text-lg tracking-wider focus:outline-none focus:border-slate-900"
            autoFocus
          />
          <button
            onClick={() => setShow((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-900"
            data-testid="toggle-password-visibility"
            type="button"
          >
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Your password is analyzed locally & transiently. Nothing is stored unless you choose "Save to history."
        </p>

        <div className="mt-8">
          <div className="flex items-baseline justify-between mb-2">
            <span className="label-xs">Strength</span>
            <span className="font-mono text-xs text-slate-500">
              {result ? `${result.score} / 100` : "—"}
            </span>
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: segments }).map((_, i) => (
              <div
                key={i}
                className={`h-3 flex-1 border border-slate-200 ${
                  i < filledSegments && result ? SCORE_COLOR(result.score) : "bg-slate-100"
                }`}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xl font-black tracking-tight" data-testid="password-label">
              {result?.label ?? "Awaiting input"}
            </span>
            {loading && <span className="text-xs font-mono text-slate-400">calculating…</span>}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-0 border border-slate-200">
          {CHECKS.map((c, i) => {
            const passed = result?.checks?.[c.key];
            return (
              <div
                key={c.key}
                className={`flex items-center gap-3 px-4 py-3 ${
                  i % 2 === 0 ? "border-r border-slate-200" : ""
                } ${i < CHECKS.length - 2 ? "border-b border-slate-200" : ""}`}
                data-testid={`check-${c.key}`}
              >
                <div
                  className={`w-5 h-5 flex items-center justify-center ${
                    passed ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {passed ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                </div>
                <span className="text-sm">{c.label}</span>
              </div>
            );
          })}
        </div>

        <button
          onClick={saveToHistory}
          disabled={!pwd || savedOnce}
          className="mt-6 border border-slate-900 text-slate-900 px-4 py-2 text-xs font-bold tracking-[0.15em] uppercase hover:bg-slate-900 hover:text-white disabled:opacity-50"
          data-testid="save-password-scan"
        >
          {savedOnce ? "Saved to session" : "Save to history"}
        </button>
      </div>

      <div className="p-6 lg:p-8 bg-slate-50 min-h-[400px]">
        <div className="label-xs mb-3">Attack Analysis</div>

        {!result ? (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center border border-dashed border-slate-300 p-10">
            <div className="w-14 h-14 bg-white border border-slate-200 flex items-center justify-center mb-4">
              <KeyRound className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-sm text-slate-500">Enter a password to see crack-time estimates.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-0 border border-slate-200 bg-white">
              <div className="p-4 border-r border-slate-200">
                <div className="label-xs">Length</div>
                <div className="font-mono text-2xl font-black mt-1">{result.length}</div>
              </div>
              <div className="p-4">
                <div className="label-xs">Entropy</div>
                <div className="font-mono text-2xl font-black mt-1">{result.entropy_bits}<span className="text-sm ml-1 font-normal">bits</span></div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-4">
              <div className="label-xs mb-1">Offline crack (GPU, 10B/s)</div>
              <div className="font-mono text-lg" data-testid="crack-offline">{result.crack_time_offline}</div>
              <div className="divider-dotted my-3" />
              <div className="label-xs mb-1">Online throttled (100/s)</div>
              <div className="font-mono text-lg" data-testid="crack-online">{result.crack_time_online_throttled}</div>
            </div>

            {result.issues?.length > 0 && (
              <div>
                <div className="label-xs mb-2 text-red-700">Issues · {result.issues.length}</div>
                <ul className="space-y-1.5">
                  {result.issues.map((x, i) => (
                    <li key={i} className="text-sm bg-white border-l-4 border-red-500 px-3 py-2">
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.tips?.length > 0 && (
              <div>
                <div className="label-xs mb-2">Tips</div>
                <ul className="space-y-1.5">
                  {result.tips.map((x, i) => (
                    <li key={i} className="text-sm bg-white border border-slate-200 px-3 py-2">
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
