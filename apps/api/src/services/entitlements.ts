// Pricing v2 — central plan/entitlement enforcement.
// See docs/PRD-pricing-plans.md. Every paid action (posting a job, unlocking a
// candidate's number, downloading a CV) is metered HERE on the server so the
// frontend can never bypass a limit. Candidate and employer plans never share
// state (separate ledgers, separate columns).
import { EMPLOYER_CREDIT_COST } from "@workisto/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "../middleware/error";

type Admin = SupabaseClient;

export type EmployerAction = "job_post" | "number_unlock" | "cv_download";

// Which employer counter backs each action, and the credit fallback cost.
const ACTION_MAP: Record<EmployerAction, { column: string; cost: number; reason: string }> = {
  job_post:      { column: "job_posts_remaining",    cost: EMPLOYER_CREDIT_COST.job_post,      reason: "job_post" },
  number_unlock: { column: "unlocks_remaining",      cost: EMPLOYER_CREDIT_COST.number_unlock, reason: "number_unlock" },
  cv_download:   { column: "cv_downloads_remaining", cost: EMPLOYER_CREDIT_COST.cv_download,   reason: "cv_download" },
};

export interface Plan {
  id: number;
  tier?: string | null;
  is_credit_based?: boolean;
  feature_flags?: Record<string, unknown> | null;
  [k: string]: unknown;
}

/** Read the employer's active plan row (or null if on Free / none). */
export async function resolveEmployerPlan(admin: Admin, employer: { current_plan_id?: number | null }): Promise<Plan | null> {
  if (!employer.current_plan_id) return null;
  const { data } = await admin.from("plans").select("*").eq("id", employer.current_plan_id).maybeSingle();
  return (data as Plan) ?? null;
}

export async function resolveCandidatePlan(admin: Admin, profile: { current_plan_id?: number | null }): Promise<Plan | null> {
  if (!profile.current_plan_id) return null;
  const { data } = await admin.from("plans").select("*").eq("id", profile.current_plan_id).maybeSingle();
  return (data as Plan) ?? null;
}

/** Feature-flag check against a resolved plan. Missing plan/flag = no access. */
export function planHasFeature(plan: Plan | null, flag: string): boolean {
  return !!plan?.feature_flags && (plan.feature_flags as Record<string, unknown>)[flag] === true;
}

/**
 * Charge an employer for an action: spend from the matching quota counter
 * first, falling back to the credit balance. Atomic-ish: re-reads the row and
 * writes the decremented value + a ledger entry. Throws 402 if neither quota
 * nor credits can cover it.
 *
 * Returns how the charge was satisfied so the caller can record provenance.
 */
export async function chargeEmployer(
  admin: Admin,
  employerId: number,
  action: EmployerAction,
  refId?: number,
): Promise<{ source: "quota" | "credit"; cost: number }> {
  const map = ACTION_MAP[action];
  // Re-read the freshest counters under the service role.
  const { data: emp, error } = await admin
    .from("employers")
    .select("id, credits, job_posts_remaining, unlocks_remaining, cv_downloads_remaining")
    .eq("id", employerId)
    .single();
  if (error || !emp) throw new HttpError(404, "employer_not_found");

  const remaining = Number((emp as Record<string, number>)[map.column] ?? 0);

  if (remaining > 0) {
    await admin.from("employers").update({ [map.column]: remaining - 1 }).eq("id", employerId);
    await admin.from("employer_credit_ledger").insert({
      employer_id: employerId, delta: 0, reason: `${map.reason}_quota`, ref_id: refId ?? null,
    });
    return { source: "quota", cost: 0 };
  }

  const credits = Number(emp.credits ?? 0);
  if (credits >= map.cost) {
    await admin.from("employers").update({ credits: credits - map.cost }).eq("id", employerId);
    await admin.from("employer_credit_ledger").insert({
      employer_id: employerId, delta: -map.cost, reason: map.reason, ref_id: refId ?? null,
    });
    return { source: "credit", cost: map.cost };
  }

  throw new HttpError(402, action === "job_post" ? "insufficient_credits" : "insufficient_balance");
}

/** Refund a quota/credit charge (e.g. a job post that gets rejected). */
export async function refundEmployer(admin: Admin, employerId: number, action: EmployerAction, source: "quota" | "credit") {
  const map = ACTION_MAP[action];
  const { data: emp } = await admin.from("employers").select("*").eq("id", employerId).single();
  if (!emp) return;
  if (source === "quota") {
    const cur = Number((emp as Record<string, number>)[map.column] ?? 0);
    await admin.from("employers").update({ [map.column]: cur + 1 }).eq("id", employerId);
    await admin.from("employer_credit_ledger").insert({ employer_id: employerId, delta: 0, reason: `${map.reason}_refund_quota` });
  } else {
    await admin.from("employers").update({ credits: Number(emp.credits ?? 0) + map.cost }).eq("id", employerId);
    await admin.from("employer_credit_ledger").insert({ employer_id: employerId, delta: map.cost, reason: `${map.reason}_refund` });
  }
}

/** Mask a phone/email so it never leaks before the employer pays to unlock. */
export function maskContact(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.includes("@")) {
    const [user, domain] = value.split("@");
    const head = user.slice(0, 2);
    return `${head}${"•".repeat(Math.max(3, user.length - 2))}@${domain}`;
  }
  // phone: keep last 3 digits
  const tail = value.slice(-3);
  return `${"•".repeat(Math.max(4, value.length - 3))}${tail}`;
}
