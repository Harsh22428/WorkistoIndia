// Multi-role partner referral system — shared resolver + award logic.
//
// ARC + BD partners each get a stored, unique referral code (NAME + 3 digits,
// e.g. SHAR123) on users.referral_code. The code is entered optionally on the
// candidate / employer / ARC register forms. The referrer earns ONE point (a
// count, not money) per referred person — awarded ONLY when that person
// completes their profile. Strict role rules:
//   ARC code (registration_partner) → candidate registration only
//   BD  code (bd_partner)           → ARC, candidate, or employer registration
//                                     (BD partners work the whole funnel)
//
// The referred-person→referrer link is the pre-existing users.referred_by
// column; points are partner_commissions rows (event_type='verified_profile').
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "../middleware/error";

type Admin = SupabaseClient;

// ---------------------------------------------------------------------------
// Code generation
// ---------------------------------------------------------------------------

function referralNameBase(name: string): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  const cleaned = first.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!cleaned) return "PART";
  // Keep enough of the first name to leave room for 3 digits + A/B (16 total).
  return cleaned.slice(0, 12);
}

/** Generate a unique referral code from a name and partner role:
 *  first name (uppercase, alphanumeric) + a 3-digit zero-padded number + role
 *  suffix (A for ARC/registration_partner, B for BD partner). Retries on
 *  collision. */
export async function generatePartnerReferralCode(
  admin: Admin,
  name: string,
  role: "registration_partner" | "bd_partner",
): Promise<string> {
  const base = referralNameBase(name);
  const suffix = role === "registration_partner" ? "A" : "B";

  for (let attempts = 0; attempts < 100; attempts++) {
    const code = `${base}${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}${suffix}`;
    const { data } = await admin.from("users").select("id").eq("referral_code", code).maybeSingle();
    if (!data) return code; // unique
  }
  // Extremely unlikely: 4-digit suffix.
  return `${base}${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}${suffix}`;
}

// ---------------------------------------------------------------------------
// Code resolution + strict role-combo validation
// ---------------------------------------------------------------------------

export type ReferralRoleCombo = "candidate" | "employer" | "arc";

/** Resolve a partner referral code to the referrer's users.id, enforcing the
 *  role rules. Returns null for an empty/unknown code (silently ignored).
 *  Throws HttpError when the code is valid but the combo is not allowed —
 *  which now means only an ARC code used outside candidate signup. */
export async function resolvePartnerReferrer(
  admin: Admin,
  code: string | undefined,
  referredRole: ReferralRoleCombo,
): Promise<number | null> {
  const trimmed = (code ?? "").trim().toUpperCase();
  if (!trimmed) return null;

  const { data: referrer } = await admin
    .from("users")
    .select("id, role")
    .eq("referral_code", trimmed)
    .maybeSingle();
  if (!referrer) return null;

  if (referrer.role === "registration_partner") {
    if (referredRole !== "candidate") throw new HttpError(400, "arc_code_only_for_candidates");
    return referrer.id;
  }
  if (referrer.role === "bd_partner") {
    // BD partners work the whole funnel — they bring in ARC centres, employers,
    // and candidates — so every referred role is valid for a BD code. Only the
    // ARC restriction above is a real constraint.
    return referrer.id;
  }
  // Code belongs to a non-partner — not a valid referral code.
  return null;
}

// ---------------------------------------------------------------------------
// Point award on profile completion (idempotent)
// ---------------------------------------------------------------------------

/** Award 1 point to the referrer when the referred person completes their
 *  profile. Idempotent: partner_commissions has a partial UNIQUE index on
 *  (reference_id) WHERE event_type='verified_profile', so a referred user can
 *  only ever award their referrer once — duplicate inserts are swallowed.
 *  Returns true when a new point was inserted. */
export async function awardReferralPointOnProfileComplete(admin: Admin, referredUserId: number): Promise<boolean> {
  const { data: referred } = await admin
    .from("users")
    .select("referred_by, role")
    .eq("id", referredUserId)
    .maybeSingle();
  if (!referred?.referred_by) return false;

  const { error } = await admin.from("partner_commissions").insert({
    partner_id: referred.referred_by,
    event_type: "verified_profile",
    reference_id: referredUserId,
    amount: 1,
    status: "pending",
    meta: { referred_role: referred.role },
  });

  if (error) {
    // 23505 = unique violation → already awarded for this referred user.
    if ((error as { code?: string }).code === "23505") return false;
    throw error;
  }
  return true;
}
