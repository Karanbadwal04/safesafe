import { useEffect, useState } from "react";
import { api, getSessionId } from "../lib/api";
import { Link } from "react-router-dom";
import { Mail, KeyRound, Link2, Wifi, ArrowUpRight } from "lucide-react";
import VerdictBadge from "../components/VerdictBadge";

const TOOLS = [
  { to: "/phishing", label: "Phishing Analyzer", desc: "Paste an email or SMS — get an instant scam verdict and red-flag breakdown.", Icon: Mail, tone: "bg-red-50" },
  { to: "/password", label: "Password Checker", desc: "Measure entropy, crack time, and common-password exposure.", Icon: KeyRound, tone: "bg-amber-50" },
  { to: "/url", label: "URL Safety", desc: "Spot lookalike domains, typosquats, and malicious indicators.", Icon: Link2, tone: "bg-blue-50" },
  { to: "/wifi", label: "WiFi Safety", desc: "Self-assessment for home router hardening and network risk.", Icon: Wifi, tone: "bg-emerald-50" },
];

export default function Dashboard() {
  const sid = getSessionId();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/scans/stats`, { params: { session_id: sid } }),
      api.get(`/scans`, { params: { session_id: sid, limit: 8 } }),
    ])
      .then(([s, r]) => {
        setStats(s.data);
        setRecent(r.data.items || []);
      })
      .finally(() => setLoading(false));
  }, [sid]);

  return (
    <div className="space-y-10" data-testid="dashboard">
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-0 border border-slate-200">
        <div className="lg:col-span-2 p-8 lg:p-12 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="label-xs mb-4">Personal Threat Console</div>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tight leading-[0.95]">
            Scam it.<br />
            Crack it.<br />
            <span className="bg-slate-900 text-white px-2">Trust it.</span>
          </h2>
          <p className="mt-6 text-slate-600 max-w-xl leading-relaxed">
            SafeSight is a four-in-one cyber safety toolkit for everyday people. Analyze suspicious
            messages, stress-test passwords, audit links, and score your home WiFi — in under a minute.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/phishing" data-testid="cta-analyze-phishing" className="inline-flex items-center gap-2 bg-slate-900 text-white px-5 py-3 text-sm font-bold tracking-wide hover:bg-blue-600 transition-colors">
              Analyze a Message <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link to="/password" data-testid="cta-check-password" className="inline-flex items-center gap-2 border border-slate-900 text-slate-900 px-5 py-3 text-sm font-bold tracking-wide hover:bg-slate-900 hover:text-white transition-colors">
              Check a Password
            </Link>
          </div>
        </div>

        <div className="relative bg-slate-50">
          <img
            src="https://images.unsplash.com/photo-1604194496829-503920335a1e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njd8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGdlb21ldHJpYyUyMHdoaXRlfGVufDB8fHx8MTc3Njk5MzQxOXww&ixlib=rb-4.1.0&q=85"
            alt="Abstract structure"
            className="absolute inset-0 w-full h-full object-cover mix-blend-multiply opacity-80"
          />
          <div className="relative p-8 h-full flex flex-col justify-between min-h-[260px]">
            <div className="label-xs">Live Stats</div>
            <div className="space-y-1">
              <div className="font-mono text-5xl font-black tracking-tight">
                {loading ? "—" : stats?.total ?? 0}
              </div>
              <div className="text-sm text-slate-700 font-medium">Scans this session</div>
              <div className="flex gap-2 mt-3 text-xs font-mono">
                <span className="bg-emerald-600 text-white px-2 py-0.5">{stats?.by_verdict?.safe ?? 0} safe</span>
                <span className="bg-amber-500 text-white px-2 py-0.5">{stats?.by_verdict?.warning ?? 0} warn</span>
                <span className="bg-red-600 text-white px-2 py-0.5">{stats?.by_verdict?.danger ?? 0} danger</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-2xl font-black tracking-tight">Tools</h3>
          <span className="label-xs">04 modules</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-slate-200">
          {TOOLS.map((t, i) => (
            <Link
              key={t.to}
              to={t.to}
              data-testid={`tool-card-${t.to.slice(1)}`}
              className={`group p-8 border-slate-200 hover:bg-slate-900 hover:text-white transition-all duration-200 ${
                i % 2 === 0 ? "md:border-r" : ""
              } ${i < 2 ? "md:border-b" : ""} border-t first:border-t-0 md:border-t-0 ${i > 1 ? "md:border-t" : ""}`}
            >
              <div className="flex items-start justify-between">
                <div className={`w-12 h-12 ${t.tone} group-hover:bg-white/10 border border-slate-200 group-hover:border-white/20 flex items-center justify-center`}>
                  <t.Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-5 h-5 opacity-40 group-hover:opacity-100 group-hover:rotate-45 transition-all" />
              </div>
              <h4 className="mt-6 text-xl font-bold tracking-tight">{t.label}</h4>
              <p className="mt-2 text-sm opacity-70 leading-relaxed">{t.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-2xl font-black tracking-tight">Recent Activity</h3>
          <span className="label-xs font-mono">{recent.length} entries</span>
        </div>
        {recent.length === 0 ? (
          <div className="border border-slate-200 p-10 text-center">
            <div className="label-xs mb-2">Nothing here yet</div>
            <p className="text-slate-600 text-sm">Run your first scan — try the Phishing Analyzer.</p>
          </div>
        ) : (
          <div className="border border-slate-200 divide-y divide-slate-200" data-testid="recent-scans">
            {recent.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <span className="label-xs w-20 shrink-0">{r.tool}</span>
                  <span className="text-sm truncate font-mono">{r.summary}</span>
                </div>
                <VerdictBadge verdict={r.verdict} score={r.score ?? undefined} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
