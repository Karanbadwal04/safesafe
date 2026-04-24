import { useState } from "react";
import { api, getSessionId } from "../lib/api";
import { toast } from "sonner";
import { Loader2, Link2, Search } from "lucide-react";
import VerdictBadge from "../components/VerdictBadge";

const SAMPLES = [
  "http://paypa1-secure.verify-login.top/auth",
  "https://goo.gl/3xR9kP",
  "https://github.com/openai",
  "https://xn--pple-43d.com/login",
];

export default function UrlChecker() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const analyze = async () => {
    if (!url.trim()) {
      toast.error("Paste a URL first.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post("/analyze/url", {
        session_id: getSessionId(),
        url: url.trim(),
      });
      setResult(data);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-0 border border-slate-200" data-testid="url-page">
      <div className="p-6 lg:p-8 border-b border-slate-200">
        <div className="label-xs mb-3">Input · Paste a URL</div>
        <div className="flex flex-col sm:flex-row gap-0 border border-slate-200 focus-within:border-slate-900">
          <div className="flex items-center px-4 py-3 bg-slate-50 border-b sm:border-b-0 sm:border-r border-slate-200">
            <Link2 className="w-4 h-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://suspicious-example.top/login"
            className="flex-1 px-4 py-3 font-mono text-sm focus:outline-none"
            data-testid="url-input"
            onKeyDown={(e) => e.key === "Enter" && analyze()}
          />
          <button
            onClick={analyze}
            disabled={loading}
            data-testid="analyze-url-btn"
            className="flex items-center justify-center gap-2 bg-slate-900 text-white px-6 py-3 font-bold tracking-[0.15em] uppercase text-xs hover:bg-blue-600 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Scan
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="label-xs mr-1">Examples:</span>
          {SAMPLES.map((s) => (
            <button
              key={s}
              onClick={() => setUrl(s)}
              className="text-xs border border-slate-200 px-2 py-1 hover:border-slate-900 font-mono"
              data-testid={`url-sample-${s.slice(0, 12)}`}
            >
              {s.length > 40 ? s.slice(0, 40) + "…" : s}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 lg:p-8 bg-slate-50 min-h-[400px]" data-testid="url-result">
        {!result && !loading && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center border border-dashed border-slate-300 p-10">
            <div className="w-14 h-14 bg-white border border-slate-200 flex items-center justify-center mb-4">
              <Link2 className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-sm text-slate-500 max-w-sm">
              Paste a link to inspect its domain, TLD, obfuscation patterns, and brand-impersonation signals.
            </p>
          </div>
        )}

        {loading && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
            <p className="mt-3 text-sm font-mono text-slate-500">Inspecting URL…</p>
          </div>
        )}

        {result && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <div className="min-w-0">
                <div className="label-xs mb-1">Target</div>
                <div className="font-mono text-sm break-all">{url}</div>
              </div>
              <VerdictBadge verdict={result.verdict} score={result.risk_score} size="lg" testid="url-verdict-badge" />
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="label-xs">Risk Score</span>
                <span className="font-mono text-sm">{result.risk_score} / 100</span>
              </div>
              <div className="w-full h-3 bg-slate-100 border border-slate-200">
                <div
                  className={`h-full ${
                    result.risk_score >= 70
                      ? "bg-red-600"
                      : result.risk_score >= 40
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.max(result.risk_score, 2)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="label-xs mb-2">Explanation</div>
              <p className="text-sm leading-relaxed" data-testid="url-explanation">
                {result.result?.explanation || "No explanation."}
              </p>
            </div>

            {result.result?.signals?.length > 0 && (
              <div>
                <div className="label-xs mb-2">Signals · {result.result.signals.length}</div>
                <ul className="space-y-1.5" data-testid="url-signals-list">
                  {result.result.signals.map((s, i) => (
                    <li key={i} className="bg-white border border-slate-200 px-4 py-3 flex gap-3">
                      <span className="label-xs shrink-0 w-28">{s.type}</span>
                      <span className="text-sm">{s.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.result?.recommended_actions?.length > 0 && (
              <div>
                <div className="label-xs mb-2">Recommendations</div>
                <ol className="list-decimal list-inside text-sm space-y-1.5">
                  {result.result.recommended_actions.map((a, i) => (
                    <li key={i}>{a}</li>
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
