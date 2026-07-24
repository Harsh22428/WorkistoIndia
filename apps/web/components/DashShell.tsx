"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { dashboardForRole, roleMatchesShell } from "@/lib/roleRoutes";
import { Icon } from "./ui/Icon";
import { Drawer } from "./ui/Drawer";
import { Logo } from "./ui/Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { BrandName } from "./ui/BrandName";

export type NavItem = {
  href: string;
  label: string;
  /** Key into the `nav` message namespace. Falls back to `label` when missing. */
  labelKey?: string;
  icon?: React.ReactNode;
  badge?: string | number;
  group?: string;
  /**
   * Restrict this item to specific DB roles (public.users.role). When set, the
   * item is hidden until /me confirms the user's role is included — e.g. the
   * employer-lead item shows for `bd_partner` but not `registration_partner`,
   * even though both share the /partner shell.
   */
  roles?: string[];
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
  const [drawer, setDrawer] = React.useState(false);
  const [user, setUser] = React.useState<{ email?: string; id?: string } | null>(null);
  const [dbRole, setDbRole] = React.useState<string | null>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);

  // Role-specific title/subtitle for shared shells (e.g. /partner used by both
  // registration_partner and bd_partner). Falls back to the generic shell key
  // and then to the prop so there is never a blank header while /me loads.
  const roleSpecificTitleKey = role && dbRole ? `titles.${role}_${dbRole}` : null;
  const roleSpecificSubtitleKey = role && dbRole ? `subtitles.${role}_${dbRole}` : null;
  const shellTitle =
    (roleSpecificTitleKey && tShell.has(roleSpecificTitleKey) && tShell(roleSpecificTitleKey)) ||
    (role && tShell.has(`titles.${role}`) ? tShell(`titles.${role}`) : title);
  const shellSubtitle =
    (roleSpecificSubtitleKey && tShell.has(roleSpecificSubtitleKey) && tShell(roleSpecificSubtitleKey)) ||
    (role && tShell.has(`subtitles.${role}`) ? tShell(`subtitles.${role}`) : subtitle);

  React.useEffect(() => {
    let alive = true;
    // Use getSession() (reads from local storage) instead of getUser() (network
    // round-trip). getUser holds the supabase-js auth lock while its request is
    // in flight, which serializes behind it every api() call's getSession() —
    // on a slow link that stalls all dashboard data fetches (empty credits,
    // infinite skeletons). The nav only needs the email/id for display, which
    // the stored session already carries; the API still validates the token
    // server-side on every request.
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (alive && u) setUser({ email: u.email ?? undefined, id: u.id });
    });
    return () => { alive = false; };
  }, []);

  // Role guard: middleware only checks that you're signed in, not *which*
  // dashboard you belong to. Confirm the role via /me and bounce anyone who
  // landed on the wrong shell (e.g. an employer who hit the candidate default).
  // Runs in the background — we don't block the dashboard render on it.
  React.useEffect(() => {
    if (!role) return;
    let alive = true;
    api<{ user?: { role?: string } }>("/api/auth/me")
      .then((res) => {
        if (!alive) return;
        const role_ = res?.user?.role;
        if (role_) setDbRole(role_);
        if (role_ && !roleMatchesShell(role_, role)) {
          router.replace(dashboardForRole(role_));
        }
      })
      .catch(() => { /* token/profile issues are handled by middleware + api() */ });
    return () => { alive = false; };
  }, [role, router]);

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  // Hide role-restricted items until /me resolves the DB role, so a restricted
  // item (e.g. employer lead) never flashes for a role that shouldn't see it.
  const visibleNav = React.useMemo(
    () => nav.filter((it) => !it.roles || (dbRole !== null && it.roles.includes(dbRole))),
    [nav, dbRole],
  );

  const groups = React.useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const it of visibleNav) {
      const g = it.group ?? "Main";
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(it);
    }
    return Array.from(map.entries());
  }, [visibleNav]);

  // Header bell → the role's notifications page, when it has one (candidate,
  // admin). Roles without a notifications page render no bell rather than a
  // dead button.
  const notifHref = React.useMemo(() => nav.find((n) => n.href.includes("/notifications"))?.href ?? null, [nav]);

  const isActive = (href: string) => pathname === href || (href !== `/${role}` && pathname?.startsWith(href + "/"));

  const Sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5 lg:px-6">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold">
          <Logo size={36} priority />
          <BrandName>WorkistoIndia Staffing</BrandName>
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
                {notifHref && (
                  <Link href={notifHref} className="btn-icon btn-outline" aria-label="Notifications"><Icon.Bell /></Link>
                )}
              </div>

              <Link
                href="/"
                className="btn btn-outline hidden h-9 items-center gap-1.5 px-3 text-sm sm:inline-flex"
                aria-label={tShell.has("home") ? tShell("home") : "Home"}
              >
                <Icon.Home size={16} />
                <span className="hidden md:inline">{tShell.has("home") ? tShell("home") : "Home"}</span>
              </Link>
              <Link
                href="/"
                className="btn-icon btn-outline sm:hidden"
                aria-label={tShell.has("home") ? tShell("home") : "Home"}
              >
                <Icon.Home />
              </Link>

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
