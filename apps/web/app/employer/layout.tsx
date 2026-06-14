import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

const NAV: NavItem[] = [
  { href: "/employer", label: "Dashboard", labelKey: "dashboard", icon: <Icon.Sparkles size={16} />, group: "Main" },
  { href: "/employer/profile", label: "Company Profile", labelKey: "companyProfile", icon: <Icon.Building size={16} />, group: "Main" },
  { href: "/employer/post-job", label: "Post Job", labelKey: "postJob", icon: <Icon.Plus size={16} />, group: "Hiring" },
  { href: "/employer/jobs", label: "Job Management", labelKey: "jobManagement", icon: <Icon.Briefcase size={16} />, group: "Hiring" },
  { href: "/employer/applications", label: "Applications", labelKey: "applications", icon: <Icon.Document size={16} />, group: "Hiring" },
  { href: "/employer/recommended", label: "AI Recommended", labelKey: "recommended", icon: <Icon.Sparkles size={16} />, group: "Talent" },
  { href: "/employer/search", label: "Candidate Search", labelKey: "candidateSearch", icon: <Icon.Search size={16} />, group: "Talent" },
  { href: "/employer/interviews", label: "Interviews", labelKey: "interviews", icon: <Icon.Calendar size={16} />, group: "Talent" },
  { href: "/employer/credits", label: "Credits", labelKey: "credits", icon: <Icon.Wallet size={16} />, group: "Account" },
  { href: "/employer/analytics", label: "Analytics", labelKey: "analytics", icon: <Icon.TrendingUp size={16} />, group: "Account" },
];

export default function EL({ children }: { children: React.ReactNode }) {
  return <DashShell role="employer" title="Employer dashboard" subtitle="Post jobs, review applicants, and hire faster" nav={NAV}>{children}</DashShell>;
}
