// Pricing v3 — employer referral program.
//
// An employer shares their referral code. When a NEW employer signs up with that
// code and later makes their FIRST PAID purchase, the referrer earns
// REFERRAL_AWARD_CREDITS. Those credits are redeemable for whole plans (see
// REFERRAL_REDEEM_COST) — they are NOT a per-action spend currency.
import type { SupabaseClient } from "@supabase/supabase-js";

type Admin = SupabaseClient;

// Credits earned per successful (paid) referral.
export const REFERRAL_AWARD_CREDITS = 10;

// Referral-credit cost to redeem each employer tier (by plans.tier).
export const REFERRAL_REDEEM_COST: Record<string, number> = {
  premium_post: 30,
  standard:     30,
  most_popular: 60,
  smart:        90,
  corporate:    150,
};

/** Deterministic share code for an employer. */
export function referralCodeFor(employerId: number): string {
  return `EMP${employerId}`;
}

/**
 * Credit a referrer the first time their referred employer makes a paid
 * purchase. Idempotent: employer_referrals has UNIQUE(referred_employer_id), so
 * a duplicate insert is swallowed and the referrer is never double-credited.
 */
export async function awardReferralOnFirstPurchase(
  admin: Admin,
  employer: { id: number; referred_by_employer?: number | null; referral_qualified?: boolean | null },
): Promise<void> {
  if (!employer.referred_by_employer || employer.referral_qualified) return;

  const { error } = await admin.rpc("award_employer_plan_referral", { p_employer: employer.id });
  if (error) throw error;
}
