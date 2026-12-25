import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", labelKey: "dashboard", icon: <Icon.Sparkles size={16} />, group: "Overview" },
  { href: "/admin/users", label: "Candidates", labelKey: "candidates", icon: <Icon.Users size={16} />, group: "People" },
  { href: "/admin/employers", label: "Employers", labelKey: "employers", icon: <Icon.Building size={16} />, group: "People" },
  { href: "/admin/arc", label: "ARC Partners", labelKey: "arcPartners", icon: <Icon.ShieldCheck size={16} />, group: "People" },
  { href: "/admin/bd", label: "BD Partners", labelKey: "bdPartners", icon: <Icon.Briefcase size={16} />, group: "People" },
  { href: "/admin/partner-referrals", label: "Partner Referrals", labelKey: "partnerReferrals", icon: <Icon.Sparkles size={16} />, group: "People" },
  { href: "/admin/jobs", label: "Job Moderation", labelKey: "jobModeration", icon: <Icon.Briefcase size={16} />, group: "Content" },
  { href: "/admin/job-reports", label: "Job Reports", icon: <Icon.Document size={16} />, group: "Content" },
  { href: "/admin/applications", label: "Applications", labelKey: "applications", icon: <Icon.Document size={16} />, group: "Content" },
  { href: "/admin/services", label: "Career Services", labelKey: "services", icon: <Icon.Sparkles size={16} />, group: "Content" },
  { href: "/admin/leads", label: "Assisted Hiring", labelKey: "leads", icon: <Icon.Phone size={16} />, group: "Revenue" },
  { href: "/admin/payments", label: "Payments", labelKey: "payments", icon: <Icon.Wallet size={16} />, group: "Revenue" },
  { href: "/admin/qr-payments", label: "QR Payments", labelKey: "qrPayments", icon: <Icon.Wallet size={16} />, group: "Revenue" },
  { href: "/admin/analytics", label: "Analytics", labelKey: "analytics", icon: <Icon.TrendingUp size={16} />, group: "Revenue" },
  { href: "/admin/logs", label: "Activity Logs", labelKey: "activityLogs", icon: <Icon.Document size={16} />, group: "System" },
  { href: "/admin/notifications", label: "Notifications", labelKey: "notifications", icon: <Icon.Bell size={16} />, group: "System" },
  { href: "/admin/settings", label: "Settings", labelKey: "settings", icon: <Icon.Settings size={16} />, group: "System" },
];

export default function AL({ children }: { children: React.ReactNode }) {
  return <DashShell role="admin" title="Admin console" subtitle="Moderate, monitor, and operate the platform" nav={NAV}>{children}</DashShell>;
}
