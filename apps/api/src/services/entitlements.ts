// Pricing v3 — central plan/entitlement enforcement.
// See docs/PRD-pricing-plans.md. Every metered action (posting a job, unlocking
// a candidate's full data) is enforced HERE on the server so the frontend can
// never bypass a limit.
//
// v3 changes vs v2:
//  * No per-action credit spend. Plans are self-contained quota bundles.
//  * "number_unlock" is a COMBINED action: one decrement of unlocks_remaining
//    reveals the candidate's number AND grants the CV download (CV is free
//    afterwards).
//  * Plans carry validity: an expired plan blocks all metered actions.
//  * Concurrency: a tier may own N posts but only `active_job_limit` may be live
//    at once.
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "../middleware/error";

type Admin = SupabaseClient;

// Combined-download model: cv_download is no longer a separately charged action.
export type EmployerAction = "job_post" | "number_unlock";

// Which employer counter backs each action.
const ACTION_COLUMN: Record<EmployerAction, string> = {
  job_post:      "job_posts_remaining",
  number_unlock: "unlocks_remaining", // combined candidate-database-download counter (number + CV)
};

export interface Plan {
  id: number;
  tier?: string | null;
  is_credit_based?: boolean;
  feature_flags?: Record<string, unknown> | null;
  job_post_quota?: number | null;   // NULL = unlimited total posts (gated only by active_job_limit)
  unlock_quota?: number | null;
  active_job_limit?: number | null; // NULL = 1
  duration?: number | null;         // validity in days; NULL = no expiry
  price?: number | null;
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

/** True if the employer's plan has not lapsed. A NULL expiry (Free / no plan) is
 *  never "expired"; paid plans set current_plan_expiry on activation. */
export function isPlanExpired(employer: { current_plan_expiry?: string | null }): boolean {
  if (!employer.current_plan_expiry) return false;
  return new Date(employer.current_plan_expiry).getTime() <= Date.now();
}

/** Candidate-side mirror of isPlanExpired. NULL expiry (Free / Assisted) never
 *  lapses; paid tiers set current_plan_expiry in grantCandidatePlan. */
export function isCandidatePlanExpired(profile: { current_plan_expiry?: string | null }): boolean {
  if (!profile.current_plan_expiry) return false;
  return new Date(profile.current_plan_expiry).getTime() <= Date.now();
}

/**
 * True if the candidate's active (non-lapsed) plan carries `flag`. This is the
 * single read used to gate every candidate feature. Reads the profile fresh so
 * it can never be spoofed from the client.
 */
export async function candidateHasFeature(admin: Admin, userId: number, flag: string): Promise<boolean> {
  const { data: profile } = await admin
    .from("candidate_profiles")
    .select("current_plan_id, current_plan_expiry")
    .eq("user_id", userId)
    .maybeSingle();
  if (!profile || isCandidatePlanExpired(profile)) return false;
  const plan = await resolveCandidatePlan(admin, profile);
  return planHasFeature(plan, flag);
}

/**
 * Throwing guard for gated candidate routes — the candidate-side counterpart to
 * chargeEmployer. Throws 402 plan_expired when the plan has lapsed, or
 * 402 feature_locked:<flag> when the active plan doesn't include the feature.
 */
export async function requireCandidateFeature(admin: Admin, userId: number, flag: string): Promise<void> {
  const { data: profile } = await admin
    .from("candidate_profiles")
    .select("current_plan_id, current_plan_expiry")
    .eq("user_id", userId)
    .maybeSingle();
  if (profile && isCandidatePlanExpired(profile)) throw new HttpError(402, "plan_expired");
  const plan = profile ? await resolveCandidatePlan(admin, profile) : null;
  if (!planHasFeature(plan, flag)) throw new HttpError(402, `feature_locked:${flag}`);
}

/**
 * Batch-resolve `userId → has-active-flag?` for the crons, which fan out over
 * thousands of candidates and must not issue one plan lookup per row. Loads
 * every distinct plan once and tests each candidate's plan + expiry locally.
 */
export async function candidatePlanFlagMap(
  admin: Admin,
  candidates: Array<{ user_id: number; current_plan_id?: number | null; current_plan_expiry?: string | null }>,
  flag: string,
): Promise<Map<number, boolean>> {
  const planIds = [...new Set(candidates.map((c) => c.current_plan_id).filter((x): x is number => x != null))];
  const flagByPlan = new Map<number, boolean>();
  if (planIds.length) {
    const { data: plans } = await admin.from("plans").select("id, feature_flags").in("id", planIds);
    for (const p of (plans ?? []) as Plan[]) flagByPlan.set(p.id, planHasFeature(p, flag));
  }
  const out = new Map<number, boolean>();
  for (const c of candidates) {
    const active = c.current_plan_id != null && !isCandidatePlanExpired(c) && flagByPlan.get(c.current_plan_id) === true;
    out.set(c.user_id, active);
  }
  return out;
}

/**
 * Charge an employer for a metered action by spending from the matching quota
 * counter. v3 is quota-only (no credit fallback). Throws 402 when the plan is
 * expired, the active-job concurrency cap is hit, or the quota is exhausted.
 *
 * Returns provenance + whether a counter was actually decremented (unlimited
 * tiers don't decrement, so they aren't refundable).
 */
export async function chargeEmployer(
  admin: Admin,
  employerId: number,
  action: EmployerAction,
  refId?: number,
): Promise<{ source: "quota"; cost: number; decremented: boolean }> {
  const { data: emp, error } = await admin
    .from("employers")
    .select("id, current_plan_id, current_plan_expiry, job_posts_remaining, unlocks_remaining")
    .eq("id", employerId)
    .single();
  if (error || !emp) throw new HttpError(404, "employer_not_found");

  if (isPlanExpired(emp)) throw new HttpError(402, "plan_expired");

  const plan = await resolveEmployerPlan(admin, emp);

  if (action === "job_post") {
    // Concurrency cap: count this employer's currently-live (or pending) jobs.
    // The caller inserts the new pending job BEFORE charging, so it's included
    // in this count — hence compare strictly greater than the limit.
    const limit = Number(plan?.active_job_limit ?? 1);
    const { count } = await admin
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("employer_id", employerId)
      .in("status", ["active", "pending_approval"]);
    if ((count ?? 0) > limit) throw new HttpError(402, "active_job_limit_reached");

    // Unlimited-total tiers (job_post_quota NULL): no decrement, but a plan must
    // still be active.
    if (plan && plan.job_post_quota == null) {
      await admin.from("employer_credit_ledger").insert({
        employer_id: employerId, delta: 0, reason: "job_post_unlimited", ref_id: refId ?? null,
      });
      return { source: "quota", cost: 0, decremented: false };
    }

    const remaining = Number((emp as Record<string, number>).job_posts_remaining ?? 0);
    if (remaining <= 0) throw new HttpError(402, "no_job_posts_left");
    await admin.from("employers").update({ job_posts_remaining: remaining - 1 }).eq("id", employerId);
    await admin.from("employer_credit_ledger").insert({
      employer_id: employerId, delta: 0, reason: "job_post_quota", ref_id: refId ?? null,
    });
    return { source: "quota", cost: 0, decremented: true };
  }

  // number_unlock — combined number + CV download.
  const remaining = Number((emp as Record<string, number>).unlocks_remaining ?? 0);
  if (remaining <= 0) throw new HttpError(402, "no_downloads_left");
  await admin.from("employers").update({ unlocks_remaining: remaining - 1 }).eq("id", employerId);
  await admin.from("employer_credit_ledger").insert({
    employer_id: employerId, delta: 0, reason: "number_unlock_quota", ref_id: refId ?? null,
  });
  return { source: "quota", cost: 0, decremented: true };
}

/** Refund a quota charge (e.g. a job post that an admin later rejects, or a lost
 *  unlock race). v3 is quota-only; the `source` arg is accepted for call-site
 *  compatibility but always treated as a quota refund. */
export async function refundEmployer(admin: Admin, employerId: number, action: EmployerAction, _source?: "quota" | "credit") {
  const column = ACTION_COLUMN[action];
  const { data: emp } = await admin.from("employers").select("*").eq("id", employerId).single();
  if (!emp) return;
  const cur = Number((emp as Record<string, number>)[column] ?? 0);
  await admin.from("employers").update({ [column]: cur + 1 }).eq("id", employerId);
  await admin.from("employer_credit_ledger").insert({
    employer_id: employerId, delta: 0, reason: `${action}_refund_quota`,
  });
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
