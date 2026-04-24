import { NavLink, Outlet, useLocation } from "react-router-dom";
import { ShieldCheck, Mail, KeyRound, Link2, Wifi, BookOpen, Activity } from "lucide-react";
import { getSessionId } from "../lib/api";

const NAV = [
  { to: "/", label: "Dashboard", icon: Activity, testid: "nav-dashboard" },
  { to: "/phishing", label: "Phishing Analyzer", icon: Mail, testid: "nav-phishing" },
  { to: "/password", label: "Password Checker", icon: KeyRound, testid: "nav-password" },
  { to: "/url", label: "URL Safety", icon: Link2, testid: "nav-url" },
  { to: "/wifi", label: "WiFi Safety", icon: Wifi, testid: "nav-wifi" },
  { to: "/learn", label: "Threat Education", icon: BookOpen, testid: "nav-learn" },
];

export default function Layout() {
  const sid = getSessionId();
  const loc = useLocation();
  const current = NAV.find((n) => n.to === loc.pathname) || NAV[0];

  return (
    <div className="min-h-screen bg-white text-slate-900 grid grid-cols-1 lg:grid-cols-[260px_1fr]">
      <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 lg:min-h-screen flex flex-col">
        <div className="px-6 py-6 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 bg-slate-900 text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-black text-lg tracking-tight leading-none">SAFESIGHT</div>
            <div className="label-xs mt-1">Cyber Toolkit</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" data-testid="primary-nav">
          {NAV.map(({ to, label, icon: Icon, testid }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              data-testid={testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm border transition-all duration-150 ${
                  isActive
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-transparent text-slate-700 hover:bg-slate-50 hover:border-slate-200"
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="font-medium">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 font-mono break-all" data-testid="session-id">
          <div className="label-xs mb-1">Session</div>
          {sid}
        </div>
      </aside>

      <main className="flex flex-col min-h-screen">
        <div className="border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between">
          <div>
            <div className="label-xs">SafeSight / {current.label}</div>
            <h1 className="text-xl font-black tracking-tight mt-1">{current.label}</h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <div className="w-2 h-2 bg-emerald-500" />
            <span className="font-mono">All systems operational</span>
          </div>
        </div>

        <div className="flex-1 px-6 lg:px-10 py-8">
          <Outlet />
        </div>

        <footer className="border-t border-slate-200 px-6 lg:px-10 py-4 text-xs text-slate-500 flex justify-between">
          <span>© SafeSight — a personal cyber safety toolkit.</span>
          <span className="font-mono">v1.0</span>
        </footer>
      </main>
    </div>
  );
}
