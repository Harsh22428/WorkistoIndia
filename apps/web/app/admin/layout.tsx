import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: <Icon.Sparkles size={16} />, group: "Overview" },
  { href: "/admin/users", label: "Candidates", icon: <Icon.Users size={16} />, group: "People" },
  { href: "/admin/employers", label: "Employers", icon: <Icon.Building size={16} />, group: "People" },
  { href: "/admin/jobs", label: "Job Moderation", icon: <Icon.Briefcase size={16} />, group: "Content" },
  { href: "/admin/applications", label: "Applications", icon: <Icon.Document size={16} />, group: "Content" },
  { href: "/admin/services", label: "Career Services", icon: <Icon.Sparkles size={16} />, group: "Content" },
  { href: "/admin/payments", label: "Payments", icon: <Icon.Wallet size={16} />, group: "Revenue" },
  { href: "/admin/analytics", label: "Analytics", icon: <Icon.TrendingUp size={16} />, group: "Revenue" },
  { href: "/admin/notifications", label: "Notifications", icon: <Icon.Bell size={16} />, group: "System" },
  { href: "/admin/settings", label: "Settings", icon: <Icon.Settings size={16} />, group: "System" },
];

export default function AL({ children }: { children: React.ReactNode }) {
  return <DashShell role="admin" title="Admin console" subtitle="Moderate, monitor, and operate the platform" nav={NAV}>{children}</DashShell>;
}
