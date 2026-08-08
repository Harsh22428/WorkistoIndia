import { DashShell, type NavItem } from "@/components/DashShell";
import { Icon } from "@/components/ui/Icon";

const NAV: NavItem[] = [
  { href: "/partner", label: "Dashboard", labelKey: "dashboard", icon: <Icon.Sparkles size={16} />, group: "Main" },
  { href: "/partner/register-candidate", label: "Register Candidate", labelKey: "registerCandidate", icon: <Icon.Users size={16} />, group: "Sourcing", roles: ["registration_partner"] },
  { href: "/partner/add-employer", label: "Add Employer Lead", labelKey: "addEmployer", icon: <Icon.Building size={16} />, group: "Sourcing", roles: ["bd_partner"] },
  { href: "/partner/refer-employer", label: "Refer Employer", labelKey: "referEmployer", icon: <Icon.Briefcase size={16} />, group: "Sourcing", roles: ["bd_partner"] },
  { href: "/partner/refer-arc", label: "Refer ARC Partner", labelKey: "referArcPartner", icon: <Icon.Users size={16} />, group: "Sourcing", roles: ["bd_partner"] },
  { href: "/partner/commissions", label: "Commissions", labelKey: "commissions", icon: <Icon.Coins size={16} />, group: "Earnings" },
  { href: "/partner/withdraw", label: "Withdraw", labelKey: "withdraw", icon: <Icon.Wallet size={16} />, group: "Earnings" },
  { href: "/partner/profile", label: "Profile", labelKey: "profile", icon: <Icon.Users size={16} />, group: "Account" },
  // Always present, not just when KYC is outstanding — a partner who wants to
  // correct or re-upload a document needs a way back to this form.
  { href: "/partner/complete-kyc", label: "KYC documents", labelKey: "kycDocuments", icon: <Icon.Document size={16} />, group: "Account" },
];

export default function PL({ children }: { children: React.ReactNode }) {
  return <DashShell role="partner" title="Partner dashboard" subtitle="Bring users in, earn commissions, withdraw to your bank" nav={NAV}>{children}</DashShell>;
}
