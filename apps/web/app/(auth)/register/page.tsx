"use client";
import { useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function Register() {
  const params = useSearchParams();
  const router = useRouter();
  const rawRole = params.get("role");
  // Referral code from a partner's shared link (/register?ref=SHAR123).
  const refCode = params.get("ref");

  // Partner tracks (ARC + BD) share the dedicated partner registration portal,
  // which carries the ARC⇄BD toggle and per-type KYC steps. Preserve the ref code.
  useEffect(() => {
    if (rawRole === "registration_partner") router.replace(`/arc/register${refCode ? `?ref=${refCode}` : ""}`);
    else if (rawRole === "bd_partner") router.replace(`/arc/register?type=bd${refCode ? `&ref=${refCode}` : ""}`);
  }, [rawRole, refCode, router]);

  return <RegisterForm initialRole={rawRole ?? "candidate"} initialReferralCode={refCode ?? undefined} />;
}
