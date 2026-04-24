import { useEffect, useState } from "react";
import { api, getSessionId } from "../lib/api";
import { toast } from "sonner";
import { Loader2, Wifi, RotateCcw } from "lucide-react";
import VerdictBadge from "../components/VerdictBadge";

export default function WifiSafety() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/wifi/questions").then((r) => setQuestions(r.data.questions || []));
  }, []);

  const allAnswered = questions.length > 0 && questions.every((q) => answers[q.id]);

  const submit = async () => {
    if (!allAnswered) {
      toast.error("Please answer every question.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post("/analyze/wifi", {
        session_id: getSessionId(),
        answers,
      });
      setResult(data);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not score.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setAnswers({});
    setResult(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-0 border border-slate-200" data-testid="wifi-page">
      <div className="p-6 lg:p-8 border-b lg:border-b-0 lg:border-r border-slate-200">
        <div className="label-xs mb-3">Self-Assessment · 6 Questions</div>
        <h3 className="text-2xl font-black tracking-tight mb-2">Is your home WiFi hardened?</h3>
        <p className="text-sm text-slate-600 mb-6 max-w-lg leading-relaxed">
          Browsers can't scan your network directly — so we audit the high-impact settings every router owner should know. Answer honestly; we score the result.
        </p>

        <div className="space-y-6" data-testid="wifi-questions">
          {questions.map((q, qi) => (
            <fieldset key={q.id} className="border border-slate-200 p-5">
              <legend className="label-xs px-2">Q{qi + 1}</legend>
              <div className="font-bold text-sm mb-4">{q.label}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const active = answers[q.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: opt.value }))}
                      data-testid={`wifi-${q.id}-${opt.value}`}
                      className={`text-left px-3 py-2.5 text-sm border transition-colors ${
                        active
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 hover:border-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={submit}
            disabled={loading || !allAnswered}
            data-testid="wifi-submit-btn"
            className="flex items-center justify-center gap-2 bg-slate-900 text-white px-6 py-3 font-bold tracking-[0.15em] uppercase text-xs hover:bg-blue-600 disabled:opacity-40 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wifi className="w-4 h-4" />}
            Score my WiFi
          </button>
          <button
            onClick={reset}
            className="flex items-center gap-2 border border-slate-300 text-slate-700 px-4 py-3 text-xs font-bold tracking-[0.15em] uppercase hover:border-slate-900"
            data-testid="wifi-reset-btn"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="p-6 lg:p-8 bg-slate-50 min-h-[400px]">
        <div className="label-xs mb-3">Network Score</div>
        {!result && !loading && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center border border-dashed border-slate-300 p-10">
            <div className="w-14 h-14 bg-white border border-slate-200 flex items-center justify-center mb-4">
              <Wifi className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-sm text-slate-500">Answer every question and submit to see your score.</p>
          </div>
        )}

        {loading && (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
          </div>
        )}

        {result && (
          <div className="space-y-6" data-testid="wifi-result">
            <div className="bg-white border border-slate-200 p-6">
              <div className="flex items-baseline justify-between">
                <div className="label-xs">Status</div>
                <VerdictBadge verdict={result.verdict} size="md" testid="wifi-verdict-badge" />
              </div>
              <div className="mt-4 flex items-end gap-2">
                <span className="font-mono text-6xl font-black tracking-tight">{result.percent}</span>
                <span className="font-mono text-2xl text-slate-400 pb-1">%</span>
              </div>
              <div className="text-sm font-bold mt-1">{result.label}</div>
              <div className="w-full h-2 bg-slate-100 border border-slate-200 mt-4">
                <div
                  className={`h-full ${
                    result.verdict === "safe"
                      ? "bg-emerald-600"
                      : result.verdict === "warning"
                      ? "bg-amber-500"
                      : "bg-red-600"
                  }`}
                  style={{ width: `${result.percent}%` }}
                />
              </div>
            </div>

            {result.risks?.length > 0 && (
              <div>
                <div className="label-xs mb-2 text-red-700">Risks</div>
                <ul className="space-y-1.5">
                  {result.risks.map((r, i) => (
                    <li key={i} className="bg-white border-l-4 border-red-500 px-3 py-2 text-sm">{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.wins?.length > 0 && (
              <div>
                <div className="label-xs mb-2 text-emerald-700">Wins</div>
                <ul className="space-y-1.5">
                  {result.wins.map((r, i) => (
                    <li key={i} className="bg-white border-l-4 border-emerald-500 px-3 py-2 text-sm">{r}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="label-xs mb-2">Recommendations</div>
              <ol className="list-decimal list-inside text-sm space-y-1.5" data-testid="wifi-recommendations">
                {result.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
