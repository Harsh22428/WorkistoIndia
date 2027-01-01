"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

// Auth presence is enforced by middleware.ts; the super_admin ROLE check is
// enforced API-side (requireAdmin('super_admin')). Here we confirm via /me and
// redirect anyone who isn't a super_admin (the API returns 403 → api() throws).
const NAV: NavItem[] = [
  { href: "/superadmin", label: "Overview", icon: <Icon.Sparkles size={16} />, group: "Monitor" },
  { href: "/superadmin/timeline", label: "Activity Timeline", icon: <Icon.Document size={16} />, group: "Monitor" },
  { href: "/superadmin/partners", label: "Partners (ARC)", icon: <Icon.Users size={16} />, group: "Oversight" },
  { href: "/superadmin/candidate-deletions", label: "Candidate Deletions", icon: <Icon.Document size={16} />, group: "Oversight" },
  { href: "/superadmin/recruitment-reports", label: "Conversation Reports", icon: <Icon.Document size={16} />, group: "Oversight" },
  { href: "/superadmin/mitra", label: "Jobodaya Mitra", icon: <Icon.Wallet size={16} />, group: "Oversight" },
];

export default function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isError, isLoading } = useQuery({
    queryKey: ["superadmin-me"],
    queryFn: () => api("/api/superadmin/me"),
    retry: false,
  });

  useEffect(() => {
    if (isError) router.replace("/login?next=/superadmin");
  }, [isError, router]);

  if (isLoading) return <div className="p-8 text-sm text-ink-500">Verifying access…</div>;
  if (isError) return <div className="p-8 text-sm text-ink-500">Access denied. Redirecting…</div>;

  return (
    <DashShell role="admin" title="Superadmin" subtitle="Track and trace every actor" nav={NAV}>
      {children}
    </DashShell>
  );
}
