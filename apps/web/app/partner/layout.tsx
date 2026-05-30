import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

const NAV: NavItem[] = [
  { href: "/partner", label: "Dashboard", icon: <Icon.Sparkles size={16} />, group: "Main" },
  { href: "/partner/register-candidate", label: "Register Candidate", icon: <Icon.Users size={16} />, group: "Sourcing" },
  { href: "/partner/add-employer", label: "Add Employer Lead", icon: <Icon.Building size={16} />, group: "Sourcing" },
  { href: "/partner/commissions", label: "Commissions", icon: <Icon.Coins size={16} />, group: "Earnings" },
  { href: "/partner/withdraw", label: "Withdraw", icon: <Icon.Wallet size={16} />, group: "Earnings" },
];

export default function PL({ children }: { children: React.ReactNode }) {
  return <DashShell role="partner" title="Partner dashboard" subtitle="Bring users in, earn commissions, withdraw to your bank" nav={NAV}>{children}</DashShell>;
}
