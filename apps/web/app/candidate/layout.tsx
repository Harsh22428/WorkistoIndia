import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

const NAV: NavItem[] = [
  { href: "/candidate", label: "Dashboard", icon: <Icon.Sparkles size={16} />, group: "Main" },
  { href: "/candidate/profile", label: "Profile", icon: <Icon.Users size={16} />, group: "Main" },
  { href: "/candidate/resume", label: "Resume", icon: <Icon.Document size={16} />, group: "Main" },
  { href: "/candidate/analyzer", label: "Resume Analyzer", icon: <Icon.TrendingUp size={16} />, group: "Tools" },
  { href: "/candidate/recommended", label: "Recommended Jobs", icon: <Icon.Briefcase size={16} />, group: "Jobs" },
  { href: "/candidate/applications", label: "Applications", icon: <Icon.Calendar size={16} />, group: "Jobs" },
  { href: "/candidate/saved", label: "Saved Jobs", icon: <Icon.Bookmark size={16} />, group: "Jobs" },
  { href: "/candidate/booster", label: "Profile Booster", icon: <Icon.Rocket size={16} />, group: "Premium" },
  { href: "/candidate/notifications", label: "Notifications", icon: <Icon.Bell size={16} />, group: "Account" },
  { href: "/candidate/analytics", label: "Analytics", icon: <Icon.Eye size={16} />, group: "Account" },
];

export default function CandidateLayout({ children }: { children: React.ReactNode }) {
  return <DashShell role="candidate" title="Candidate dashboard" subtitle="Find jobs, manage applications, and grow your profile" nav={NAV}>{children}</DashShell>;
}
