"use client";
import { useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function Register() {
  const params = useSearchParams();
  const router = useRouter();
  const rawRole = params.get("role");

  // Partner tracks (ARC + BD) share the dedicated partner registration portal,
  // which carries the ARC⇄BD toggle and per-type KYC steps.
  useEffect(() => {
    if (rawRole === "registration_partner") router.replace("/arc/register");
    else if (rawRole === "bd_partner") router.replace("/arc/register?type=bd");
  }, [rawRole, router]);

  return <RegisterForm initialRole={rawRole ?? "candidate"} />;
}
