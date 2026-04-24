import { ShieldAlert, ShieldCheck, AlertTriangle, Info } from "lucide-react";

const MAP = {
  safe: { bg: "bg-emerald-600", text: "text-white", label: "SAFE", Icon: ShieldCheck },
  warning: { bg: "bg-amber-500", text: "text-white", label: "SUSPICIOUS", Icon: AlertTriangle },
  danger: { bg: "bg-red-600", text: "text-white", label: "DANGER", Icon: ShieldAlert },
  info: { bg: "bg-slate-800", text: "text-white", label: "INFO", Icon: Info },
};

export default function VerdictBadge({ verdict = "info", score, size = "md", className = "", testid }) {
  const v = MAP[verdict] || MAP.info;
  const pad = size === "lg" ? "px-4 py-2 text-sm" : "px-2.5 py-1 text-xs";
  return (
    <span
      data-testid={testid || "verdict-badge"}
      className={`inline-flex items-center gap-2 ${v.bg} ${v.text} ${pad} tracking-[0.18em] uppercase font-bold ${className}`}
    >
      <v.Icon className="w-3.5 h-3.5" />
      {v.label}
      {typeof score === "number" && <span className="font-mono opacity-80">· {score}</span>}
    </span>
  );
}
