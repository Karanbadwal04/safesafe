import { AlertTriangle, Fingerprint, Link2, Wifi, Mail, ShieldCheck } from "lucide-react";

const TOPICS = [
  {
    Icon: Mail,
    title: "Anatomy of a phishing email",
    tone: "bg-red-50",
    points: [
      "Urgent language: 'Act now', 'Your account will be closed in 24 hrs'",
      "Generic greetings like 'Dear Customer' instead of your real name",
      "Mismatched URLs — hover before clicking to see the real destination",
      "Requests to confirm passwords, OTPs, or bank details",
    ],
  },
  {
    Icon: Fingerprint,
    title: "Building a password you can actually remember",
    tone: "bg-amber-50",
    points: [
      "Use 4 random words (e.g. 'giraffe-velvet-thunder-lamp') — long > complex",
      "Never reuse. Every site gets its own password",
      "Store them in a manager: Bitwarden, 1Password, KeePassXC",
      "Turn on 2-factor authentication (TOTP > SMS) everywhere",
    ],
  },
  {
    Icon: Link2,
    title: "Read a URL like a pro",
    tone: "bg-blue-50",
    points: [
      "Check the domain before the first / — 'paypal.com.secure-login.top' is NOT PayPal",
      "Beware look-alikes using 0 (zero) for O, or rn (r+n) for m",
      "Shorteners hide the real link — expand with checkshorturl.com",
      "HTTPS alone doesn't mean safe. Scammers get certificates too",
    ],
  },
  {
    Icon: Wifi,
    title: "Harden your home WiFi in 10 minutes",
    tone: "bg-emerald-50",
    points: [
      "Change the router admin password from the default sticker",
      "Enable WPA2 or WPA3 — disable WEP and WPS",
      "Update firmware (it patches serious vulnerabilities)",
      "Put smart bulbs, cameras, and guests on a separate SSID",
    ],
  },
  {
    Icon: AlertTriangle,
    title: "What to do if you clicked a scam",
    tone: "bg-red-50",
    points: [
      "Disconnect from WiFi if you downloaded anything",
      "Change the password for the impersonated site from a clean device",
      "Scan with Malwarebytes or built-in Defender",
      "Report to your bank or local cyber-crime unit if money was involved",
    ],
  },
  {
    Icon: ShieldCheck,
    title: "Daily habits that cut 90% of risk",
    tone: "bg-slate-50",
    points: [
      "Slow down. Urgency is a red flag, not a reason",
      "Go to sites directly. Type the URL; don't click suspicious links",
      "Keep your OS & browser auto-updating",
      "Back up important files — offline + cloud",
    ],
  },
];

export default function Education() {
  return (
    <div className="space-y-8" data-testid="education-page">
      <section className="border border-slate-200 p-8 lg:p-12 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8 items-end">
        <div>
          <div className="label-xs mb-3">Field Guide</div>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tight leading-[0.95]">
            Six habits. Zero fancy tools.<br />
            <span className="text-slate-500">Stay ahead of 90% of attacks.</span>
          </h2>
        </div>
        <img
          src="https://images.unsplash.com/photo-1555960840-f536ae1e4e95?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2MTJ8MHwxfHNlYXJjaHwyfHxjbGVhbiUyMHdvcmtzcGFjZSUyMHRlY2h8ZW58MHx8fHwxNzc2OTkzNDA0fDA&ixlib=rb-4.1.0&q=85"
          alt="Secure workspace"
          className="w-full max-w-xs h-40 object-cover grayscale"
        />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-slate-200">
        {TOPICS.map((t, i) => (
          <article
            key={t.title}
            className={`p-6 lg:p-8 ${i % 2 === 0 ? "md:border-r" : ""} ${i < TOPICS.length - 2 ? "md:border-b" : ""} ${i !== 0 ? "border-t md:border-t-0" : ""} border-slate-200 ${i < 2 ? "md:border-b" : ""}`}
            data-testid={`topic-${i}`}
          >
            <div className={`w-12 h-12 ${t.tone} border border-slate-200 flex items-center justify-center`}>
              <t.Icon className="w-5 h-5" />
            </div>
            <h3 className="mt-5 text-xl font-bold tracking-tight">{t.title}</h3>
            <ul className="mt-4 space-y-2">
              {t.points.map((p, j) => (
                <li key={j} className="flex gap-3 text-sm leading-relaxed">
                  <span className="font-mono text-xs text-slate-400 pt-0.5">0{j + 1}</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </div>
  );
}
