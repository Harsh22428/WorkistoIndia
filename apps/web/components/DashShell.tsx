"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { Icon } from "./ui/Icon";
import { Drawer } from "./ui/Drawer";
import { Logo } from "./ui/Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";

export type NavItem = {
  href: string;
  label: string;
  /** Key into the `nav` message namespace. Falls back to `label` when missing. */
  labelKey?: string;
  icon?: React.ReactNode;
  badge?: string | number;
  group?: string;
};

export function DashShell({
  title,
  subtitle,
  nav,
  children,
  role,
}: {
  title: string;
  subtitle?: string;
  nav: NavItem[];
  children: React.ReactNode;
  role?: "candidate" | "employer" | "partner" | "admin";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const tNav = useTranslations("nav");
  const tShell = useTranslations("shell");
  const label = (n: NavItem) => (n.labelKey && tNav.has(n.labelKey) ? tNav(n.labelKey) : n.label);
  const groupLabel = (g: string) => (tShell.has(`groups.${g}`) ? tShell(`groups.${g}`) : g);
  const shellTitle = role && tShell.has(`titles.${role}`) ? tShell(`titles.${role}`) : title;
  const shellSubtitle = role && tShell.has(`subtitles.${role}`) ? tShell(`subtitles.${role}`) : subtitle;
  const [drawer, setDrawer] = React.useState(false);
  const [user, setUser] = React.useState<{ email?: string; id?: string } | null>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive && data.user) setUser({ email: data.user.email ?? undefined, id: data.user.id });
    });
    return () => { alive = false; };
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  const groups = React.useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const it of nav) {
      const g = it.group ?? "Main";
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(it);
    }
    return Array.from(map.entries());
  }, [nav]);

  const isActive = (href: string) => pathname === href || (href !== `/${role}` && pathname?.startsWith(href + "/"));

  const Sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5 lg:px-6">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold">
          <Logo size={36} priority />
          <span>Workistoindia</span>
        </Link>
        <button onClick={() => setDrawer(false)} className="btn-icon btn-ghost lg:hidden" aria-label="Close menu"><Icon.X /></button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6 lg:px-4">
        {groups.map(([groupName, items]) => (
          <div key={groupName}>
            <div className="px-3 pb-2 text-2xs font-semibold uppercase tracking-[0.18em] text-ink-400">{groupLabel(groupName)}</div>
            <div className="space-y-0.5">
              {items.map((n) => {
                const active = isActive(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={() => setDrawer(false)}
                    className={`nav-item ${active ? "nav-item-active" : ""}`}
                  >
                    {n.icon && <span className={`grid h-7 w-7 place-items-center rounded-lg ${active ? "bg-white text-brand-700 shadow-soft" : "text-ink-400 group-hover:text-ink-700"}`}>{n.icon}</span>}
                    <span className="flex-1 truncate">{label(n)}</span>
                    {n.badge !== undefined && <span className="badge-brand">{n.badge}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-ink-100 p-4">
        <Link href="/" className="nav-item">
          <span className="grid h-7 w-7 place-items-center rounded-lg text-ink-400"><Icon.Globe size={16} /></span>
          <span>{tShell("visitSite")}</span>
        </Link>
        <button onClick={logout} className="nav-item w-full text-left text-danger-600 hover:bg-danger-50">
          <span className="grid h-7 w-7 place-items-center rounded-lg text-danger-500"><Icon.LogOut size={16} /></span>
          <span>{tShell("logout")}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-50">
      <div className="flex">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-ink-100 bg-white lg:sticky lg:top-0 lg:block lg:h-screen xl:w-72">
          {Sidebar}
        </aside>

        {/* Main column */}
        <div className="flex min-h-screen w-full min-w-0 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-30 border-b border-ink-100 bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
            <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
              <button onClick={() => setDrawer(true)} className="btn-icon btn-outline lg:hidden" aria-label="Open menu"><Icon.Menu /></button>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">{role ? role[0].toUpperCase() + role.slice(1) : "Dashboard"}</div>
                <div className="truncate font-display text-base font-semibold text-ink-900 md:text-lg">{shellTitle}</div>
              </div>

              <div className="hidden items-center gap-2 md:flex">
                <div className="relative">
                  <Icon.Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                  <input className="input w-72 pl-10" placeholder={tShell("search")} />
                </div>
                <LanguageSwitcher />
                <button className="btn-icon btn-outline" aria-label="Notifications"><Icon.Bell /></button>
              </div>

              <div className="relative">
                <button onClick={() => setMenuOpen((v) => !v)} className="flex items-center gap-2 rounded-2xl border border-ink-100 bg-white p-1.5 pr-3 text-sm font-semibold hover:bg-ink-50">
                  <span className="grid h-7 w-7 place-items-center rounded-xl bg-brand-gradient text-xs font-bold text-white">{(user?.email ?? "U")[0].toUpperCase()}</span>
                  <span className="hidden truncate sm:inline">{user?.email ?? tShell("account")}</span>
                  <Icon.ChevronDown size={14} className="text-ink-400" />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
                      <div className="border-b border-ink-100 p-3 text-xs text-ink-500">{user?.email ? <>{tShell("signedInAs")} <span className="font-semibold text-ink-800">{user.email}</span></> : tShell("signedIn")}</div>
                      <Link href={`/${role ?? "candidate"}/profile`} className="flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-ink-50"><Icon.Settings size={14}/> {tShell("profileSettings")}</Link>
                      <button onClick={logout} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-danger-600 hover:bg-danger-50"><Icon.LogOut size={14}/> {tShell("logout")}</button>
                    </div>
                  </>
                )}
              </div>
            </div>
            {shellSubtitle && <div className="border-t border-ink-100 px-4 py-2 text-xs text-ink-500 sm:px-6 lg:px-8">{shellSubtitle}</div>}
          </header>

          {/* Content */}
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
        </div>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} side="left" widthClass="max-w-xs" title={undefined}>
        <div className="-m-4">{Sidebar}</div>
      </Drawer>
    </div>
  );
}
