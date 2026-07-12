"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Button } from "./ui/Button";
import { Icon } from "./ui/Icon";
import { Drawer } from "./ui/Drawer";
import { Logo } from "./ui/Logo";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";

// Each role lands on its own dashboard. Falls back to the candidate area.
function dashboardPath(role?: string) {
  switch (role) {
    case "employer": return "/employer";
    case "registration_partner": return "/partner";
    case "admin": return "/admin";
    case "candidate":
    default: return "/candidate";
  }
}

export function SiteHeader() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Auth state. `ready` gates the auth buttons so we don't flash "Login" for a
  // logged-in user (or vice versa) before the session check resolves.
  const [user, setUser] = useState<{ role?: string; name?: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { if (active) { setUser(null); setReady(true); } return; }
      try {
        const res = await api<{ user: any }>("/api/auth/me");
        if (active) setUser(res.user);
      } catch { if (active) setUser(null); }
      if (active) setReady(true);
    }
    load();
    // Keep the header in sync when the user logs in/out in another tab or via
    // the login/callback flow without a full reload.
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) { setUser(null); setReady(true); }
      else load();
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    setUser(null);
    setOpen(false);
    router.push("/");
  }

  const links = [
    { href: "/", label: t("nav.home") },
    { href: "/services", label: t("nav.services") },
    { href: "/candidate", label: t("nav.candidate") },
    { href: "/employers", label: t("nav.employers") },
    { href: "/about", label: t("nav.about") },
    { href: "/contact", label: t("nav.contact") },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/70">
        <div className="container-app flex h-16 items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 font-display font-bold tracking-tight">
            <Logo size={36} priority />
            <span className="flex flex-col leading-tight">
              <span className="text-xl text-brand-700">{t("brand")}</span>
              <span className="text-[11px] font-medium text-ink-500">{t("brandTagline")}</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {links.map((l) => {
              const active = pathname === l.href || pathname?.startsWith(l.href + "/");
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${active ? "text-brand-700" : "text-ink-700 hover:text-ink-900 hover:bg-ink-100"}`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden md:block"><LanguageSwitcher /></div>
            {/* Auth-aware: show dashboard + logout when signed in, else Login. */}
            <div className="hidden items-center gap-2 md:flex">
              {!ready ? (
                <div className="h-8 w-20" aria-hidden />
              ) : user ? (
                <>
                  <Button href={dashboardPath(user.role)} variant="outline" size="sm">{t("nav.dashboard")}</Button>
                  <Button onClick={logout} variant="primary" size="sm">{t("nav.logout")}</Button>
                </>
              ) : (
                <Button href="/login" variant="primary" size="sm">{t("nav.login")}</Button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="btn-icon btn-outline md:hidden"
              aria-label="Open menu"
            >
              <Icon.Menu />
            </button>
          </div>
        </div>
      </header>

      <Drawer open={open} onClose={() => setOpen(false)} side="right" title={t("brand")}>
        <nav className="space-y-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="nav-item"
            >
              {l.label}
              <Icon.ChevronRight size={16} className="ml-auto text-ink-400" />
            </Link>
          ))}
        </nav>
        <div className="my-5 divider" />
        <nav className="grid grid-cols-2 gap-2 text-sm">
          <Link href="/faq" onClick={() => setOpen(false)} className="nav-item">{t("nav.faq")}</Link>
          <Link href="/help-center" onClick={() => setOpen(false)} className="nav-item">{t("nav.helpCenter")}</Link>
          <Link href="/privacy" onClick={() => setOpen(false)} className="nav-item">{t("nav.privacy")}</Link>
          <Link href="/terms" onClick={() => setOpen(false)} className="nav-item">{t("nav.terms")}</Link>
        </nav>
        <div className="my-5 divider" />
        <div className="space-y-2">
          {ready && user ? (
            <>
              <Button href={dashboardPath(user.role)} variant="outline" className="w-full" onClick={() => setOpen(false)}>{t("nav.dashboard")}</Button>
              <Button onClick={logout} variant="primary" className="w-full">{t("nav.logout")}</Button>
            </>
          ) : (
            <>
              <Button href="/login" variant="outline" className="w-full">{t("nav.login")}</Button>
              <Button href="/register" variant="primary" className="w-full">{t("nav.register")}</Button>
            </>
          )}
        </div>
        <div className="mt-5 flex items-center justify-between rounded-xl border border-ink-100 bg-ink-50 p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">Language</span>
          <LanguageSwitcher />
        </div>
      </Drawer>
    </>
  );
}

export function SiteFooter() {
  const t = useTranslations();
  return (
    <footer className="mt-16 border-t border-ink-100 bg-white">
      <div className="container-app py-10 md:py-14">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link href="/" className="flex items-center gap-2 font-display font-bold">
              <Logo size={36} />
              <span className="flex flex-col leading-tight">
                <span className="text-xl">{t("brand")}</span>
                <span className="text-[11px] font-medium text-ink-500">{t("brandTagline")}</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-sm text-ink-600">{t("tagline")}</p>
            <div className="mt-4 flex gap-2">
              <a className="btn-icon btn-outline" aria-label="Email" href="mailto:support@workistoindia.com"><Icon.Mail /></a>
              <a className="btn-icon btn-outline" aria-label="Phone" href="tel:+91 9569865556"><Icon.Phone /></a>
              <a className="btn-icon btn-outline" aria-label="Website" href="#"><Icon.Globe /></a>
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="font-display text-sm font-semibold text-ink-900">{t("footer.forCandidates")}</div>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li><Link className="hover:text-ink-900" href="/candidate">{t("footer.candidateHub")}</Link></li>
              <li><Link className="hover:text-ink-900" href="/jobs">{t("footer.findJobs")}</Link></li>
              <li><Link className="hover:text-ink-900" href="/register">{t("footer.createProfile")}</Link></li>
              <li><Link className="font-medium text-brand-700 hover:text-brand-800" href="/safety">{t("footer.candidateSafety")}</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <div className="font-display text-sm font-semibold text-ink-900">{t("footer.forEmployers")}</div>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li><Link className="hover:text-ink-900" href="/services">{t("footer.services")}</Link></li>
              <li><Link className="hover:text-ink-900" href="/employers">{t("footer.postAJob")}</Link></li>
              <li><Link className="hover:text-ink-900" href="/employers#pricing">{t("footer.pricing")}</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <div className="font-display text-sm font-semibold text-ink-900">{t("footer.company")}</div>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li><Link className="hover:text-ink-900" href="/about">About Us</Link></li>
              <li><Link className="hover:text-ink-900" href="/partner-program">{t("footer.partnerProgram")}</Link></li>
              <li><Link className="hover:text-ink-900" href="/contact">{t("footer.contact")}</Link></li>
              <li><Link className="hover:text-ink-900" href="/faq">FAQ</Link></li>
              <li><Link className="hover:text-ink-900" href="/help-center">Help Center</Link></li>
              <li><Link className="hover:text-ink-900" href="/terms">Terms &amp; Conditions</Link></li>
              <li><Link className="hover:text-ink-900" href="/privacy">Privacy Policy</Link></li>
              <li><Link className="hover:text-ink-900" href="/refund">Refund Policy</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <div className="font-display text-sm font-semibold text-ink-900">Newsletter</div>
            <p className="mt-3 text-sm text-ink-600">Job tips and platform updates.</p>
            <form className="mt-3 flex gap-2">
              <input type="email" placeholder="you@email.com" className="input flex-1" />
              <button className="btn-primary btn-sm" type="submit">Join</button>
            </form>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-ink-100 pt-6 md:flex-row">
          <div className="text-xs text-ink-500">© {new Date().getFullYear()} {t("brand")}. All rights reserved.</div>
          <div className="text-xs text-ink-500">Made with care for India.</div>
        </div>
      </div>
    </footer>
  );
}
