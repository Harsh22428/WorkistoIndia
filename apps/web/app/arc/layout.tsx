import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BrandName } from "@/components/ui/BrandName";

const STATS = [
  { value: "1 pt", label: "Per candidate onboarded" },
  { value: "Gifts", label: "Redeem your points" },
  { value: "3 min", label: "Onboarding time" },
  { value: "24×7", label: "Partner support" },
];

const STEPS = [
  { n: "01", title: "Register online", body: "Fill this form — takes under 3 minutes." },
  { n: "02", title: "Onboard candidates", body: "Use your dashboard to register job seekers at your centre." },
  { n: "03", title: "Earn points", body: "Collect a point for every candidate you onboard, redeemable for gifts." },
];

export default function ArcLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[1.1fr_1fr]">
      {/* ARC brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink-950 text-white lg:flex lg:flex-col" style={{ backgroundColor: "#0a1628" }}>
        {/* Layered background */}
        <div className="absolute inset-0 bg-[radial-gradient(55%_50%_at_20%_20%,rgba(16,185,129,0.30),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(40%_40%_at_80%_80%,rgba(16,185,129,0.12),transparent_70%)]" />
        <div className="absolute inset-0 bg-grid-faint bg-[size:28px_28px] opacity-[0.06]" />

        {/* Decorative accent line */}
        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-success-500 via-success-400 to-transparent" />

        <div className="relative flex h-full flex-col p-10 xl:p-14">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold text-white/90 hover:text-white transition-colors">
            <Logo size={34} priority />
            <BrandName className="text-brand-300" />
          </Link>

          {/* Main content */}
          <div className="my-auto max-w-[420px]">
            {/* Eyebrow */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-success-500/30 bg-success-500/10 px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-success-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
              <span className="text-xs font-semibold uppercase tracking-widest text-success-400">ARC Partner Portal</span>
            </div>

            <h2 className="font-display text-3xl font-bold leading-[1.18] text-white text-balance">
              Turn your centre into{" "}
              <span className="bg-gradient-to-r from-success-400 to-success-300 bg-clip-text text-transparent">
                a placement hub.
              </span>
            </h2>

            <p className="mt-4 text-[0.9375rem] leading-relaxed text-white/60">
              Jan Seva Kendra, cyber café, or CSC — register once and earn points for every candidate you onboard, redeemable for gifts.
            </p>

            {/* Stats grid */}
            <div className="mt-8 grid grid-cols-2 gap-2.5">
              {STATS.map((s) => (
                <div key={s.label} className="rounded-xl border border-white/8 bg-white/5 px-4 py-3 backdrop-blur-sm">
                  <div className="font-display text-xl font-bold text-success-400">{s.value}</div>
                  <div className="mt-0.5 text-xs text-white/50">{s.label}</div>
                </div>
              ))}
            </div>

            {/* How it works */}
            <div className="mt-8 space-y-3">
              {STEPS.map((s, i) => (
                <div key={s.n} className="flex items-start gap-3.5">
                  <div className="flex flex-col items-center">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-success-500/15 font-display text-xs font-bold text-success-400">
                      {s.n}
                    </span>
                    {i < STEPS.length - 1 && (
                      <div className="mt-1 w-px flex-1 bg-white/10" style={{ height: "18px" }} />
                    )}
                  </div>
                  <div className="pb-1 pt-0.5">
                    <div className="text-sm font-semibold text-white/90">{s.title}</div>
                    <div className="text-xs text-white/45">{s.body}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs text-white/35">
              <Icon.ShieldCheck size={13} className="text-success-500/70" />
              ARC — Authorized Registration Center
            </div>
            <div className="text-xs text-white/30">© {new Date().getFullYear()} <BrandName className="text-brand-300" /></div>
          </div>
        </div>
      </aside>

      {/* Auth content */}
      <main className="relative flex min-h-screen flex-col bg-white">
        <div className="flex items-center justify-between border-b border-ink-100 p-4 lg:border-0 lg:p-6">
          <Link href="/" className="flex items-center gap-2 font-display text-base font-bold text-ink-900 lg:hidden">
            <Logo size={30} priority />
            <BrandName />
          </Link>
          <div className="ml-auto"><LanguageSwitcher /></div>
        </div>
        <div className="flex flex-1 items-start justify-center p-5 sm:p-8 lg:items-center lg:p-12">
          <div className="w-full max-w-[440px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
