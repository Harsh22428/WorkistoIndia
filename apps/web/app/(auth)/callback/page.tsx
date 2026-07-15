"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { dashboardForRole } from "@/lib/roleRoutes";

// Mobile verification is NOT required at sign-in — users go straight to their
// dashboard. They can optionally verify their mobile later from their profile
// (BasicProfileForm shows a "verify" link). To re-enable the forced gate, set
// NEXT_PUBLIC_REQUIRE_MOBILE_OTP=true.
const REQUIRE_MOBILE_OTP = process.env.NEXT_PUBLIC_REQUIRE_MOBILE_OTP === "true";

export default function AuthCallback() {
  const router = useRouter();
  // An explicit `next` means the user was bounced here from a specific protected
  // page — honor it. Otherwise resolve the destination from their actual role
  // (set below from /sync) instead of assuming candidate.
  const next = useSearchParams().get("next");

  useEffect(() => {
    (async () => {
      await supabase.auth.getSession();
      let user: any = null;
      try {
        const pendingRole = typeof window !== "undefined" ? sessionStorage.getItem("pending_role") : null;
        const pendingRef = typeof window !== "undefined" ? sessionStorage.getItem("pending_referral_code") : null;
        const body: Record<string, unknown> = {};
        if (pendingRole) body.role = pendingRole;
        if (pendingRef) body.referral_code = pendingRef;
        const res = await api<{ user: any }>("/api/auth/sync", { method: "POST", body: JSON.stringify(body) });
        user = res?.user;
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("pending_role");
          sessionStorage.removeItem("pending_referral_code");
        }
      } catch { /* already provisioned */ }

      const dest = next ?? dashboardForRole(user?.role);

      if (REQUIRE_MOBILE_OTP && user && !user.mobile_verified) {
        router.replace(`/verify-phone?next=${encodeURIComponent(dest)}`);
        return;
      }
      router.replace(dest);
    })();
  }, [next, router]);

  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
      </div>
      <div>
        <h2 className="font-display text-xl font-bold">Signing you in…</h2>
        <p className="mt-1 text-sm text-ink-500">Hang tight, redirecting to your dashboard.</p>
      </div>
    </div>
  );
}
