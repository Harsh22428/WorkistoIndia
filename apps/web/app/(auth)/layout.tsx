import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BrandName } from "@/components/ui/BrandName";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink-900 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(70%_70%_at_30%_30%,rgba(31,67,240,0.45),transparent_60%)]" />
        <div className="absolute inset-0 bg-grid-faint bg-[size:32px_32px] opacity-10" />
        <div className="relative flex h-full flex-col p-10 xl:p-14">
          <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold">
            <Logo size={36} priority />
            <BrandName className="text-brand-300">Workistoindia Staffing</BrandName>
          </Link>

          <div className="my-auto max-w-md">
            <div className="strip-title text-brand-300">For India's job seekers</div>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight xl:text-4xl text-balance">
              Smart matches. WhatsApp alerts. Free for candidates.
            </h2>
            <p className="mt-4 text-white/70">
              Build a profile in minutes, generate an ATS resume, and apply in one tap. Already trusted by thousands across India.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-3">
              {[
                { v: "10L+", l: "Candidates" },
                { v: "50k+", l: "Employers" },
                { v: "1.2L+", l: "Jobs" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur">
                  <div className="font-display text-xl font-bold">{s.v}</div>
                  <div className="text-2xs uppercase tracking-wide text-white/60">{s.l}</div>
                </div>
              ))}
            </div>

            <div className="mt-10 flex items-center gap-2 text-sm text-white/70">
              <Icon.ShieldCheck className="text-success-500" />
              <span>Verified employers. Secure auth. India-first.</span>
            </div>
          </div>

          <div className="text-xs text-white/50">© {new Date().getFullYear()} <BrandName className="text-brand-300">Workistoindia Staffing</BrandName></div>
        </div>
      </aside>

      {/* Auth content */}
      <main className="relative flex min-h-screen flex-col">
        <div className="flex items-center justify-between border-b border-ink-100 bg-white p-4 lg:border-0 lg:bg-transparent lg:p-6">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold lg:hidden">
            <Logo size={32} priority />
            <BrandName>Workistoindia Staffing</BrandName>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher />
            <Link href="/login" className="btn btn-outline h-9 shrink-0 whitespace-nowrap px-4 text-sm">Log in</Link>
          </div>
        </div>
        <div className="flex flex-1 items-start justify-center p-4 sm:p-6 lg:items-center lg:p-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
