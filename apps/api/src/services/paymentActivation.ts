import { supabaseAdmin } from "../lib/supabase";
import { awardReferralOnFirstPurchase } from "./referral";

// Strategy map: activate side-effects after successful payment.
//
// Idempotency: every payment row gets at most one matching `payment_activations`
// row. If we've already succeeded for this payment_id we no-op so duplicate
// /verify or webhook calls are safe. Failures are persisted with the error
// message so an admin can replay them.
export async function activateAfterPayment(pay: any): Promise<{ status: "success" | "failed" | "skipped"; error?: string }> {
  const admin = supabaseAdmin();

  const { data: existing } = await admin
    .from("payment_activations")
    .select("status, attempt_count")
    .eq("payment_id", pay.id)
    .maybeSingle();

  if (existing?.status === "success") {
    return { status: "skipped" };
  }

  const nowIso = new Date().toISOString();
  await admin.from("payment_activations").upsert({
    payment_id: pay.id,
    status: "pending",
    attempt_count: (existing?.attempt_count ?? 0) + 1,
    last_attempt_at: nowIso,
  }, { onConflict: "payment_id" });

  try {
    await runActivationSideEffects(pay);
    await admin
      .from("payment_activations")
      .update({ status: "success", succeeded_at: nowIso, last_error: null })
      .eq("payment_id", pay.id);
    return { status: "success" };
  } catch (e: any) {
    const message = e?.message ?? String(e);
    console.error(`[paymentActivation] payment ${pay.id} failed:`, message);
    await admin
      .from("payment_activations")
      .update({ status: "failed", last_error: message })
      .eq("payment_id", pay.id);
    return { status: "failed", error: message };
  }
}

async function runActivationSideEffects(pay: any) {
  const admin = supabaseAdmin();
  const { payment_type, plan_id, user_id, meta } = pay;
  if (!plan_id) return;

  const { data: plan } = await admin.from("plans").select("*").eq("id", plan_id).single();
  if (!plan) return;

  switch (payment_type) {
    // An employer buying a plan tier. Candidate plans were removed (0041), so
    // anything else that reaches here is ignored.
    case "plan_subscription": {
      if (plan.plan_type === "employer") await grantEmployerPlan(admin, plan, user_id);
      break;
    }
    case "employer_credits": {
      const { data: emp } = await admin
        .from("employers")
        .select("id, credits")
        .eq("user_id", user_id)
        .single();
      if (emp && plan.credits) {
        // ref_id makes the ledger row idempotent against this payment.
        const { data: existingLedger } = await admin
          .from("employer_credit_ledger")
          .select("id")
          .eq("ref_id", pay.id)
          .eq("reason", "purchase")
          .maybeSingle();
        if (!existingLedger) {
          await admin.from("employers").update({ credits: emp.credits + plan.credits }).eq("id", emp.id);
          await admin.from("employer_credit_ledger").insert({
            employer_id: emp.id,
            delta: plan.credits,
            reason: "purchase",
            ref_id: pay.id,
          });
        }
      }
      break;
    }
    case "featured_job": {
      const jobId = meta?.job_id;
      if (jobId) {
        const days = plan.duration ?? 7;
        const start = new Date();
        const end = new Date(Date.now() + days * 86400 * 1000);
        await admin.from("job_features").insert({
          job_id: jobId,
          feature_start: start.toISOString(),
          feature_end: end.toISOString(),
          feature_type: plan.plan_key === "feat_homepage" ? "homepage" : "top_search",
        });
        await admin.from("jobs").update({ featured_status: true }).eq("id", jobId);
      }
      break;
    }
  }
}

// Grant (or renew) an employer plan. v3 is fully quota-based with validity.
// `opts.paid` is false when the plan is unlocked via referral credits (a
// redemption, not a purchase) so it never counts as a referral-qualifying buy.
export async function grantEmployerPlan(admin: any, plan: any, userId: number, opts: { paid?: boolean } = {}) {
  const { data: emp } = await admin.from("employers").select("*").eq("user_id", userId).single();
  if (!emp) return;

  const update: Record<string, any> = { current_plan_id: plan.id };

  // Validity window (v3): paid tiers carry duration in days; Free/Assisted none.
  update.current_plan_expiry = plan.duration
    ? new Date(Date.now() + Number(plan.duration) * 86400 * 1000).toISOString()
    : null;

  // Top up quota counters. NULL quota = unlimited (Smart/Corporate posts) →
  // leave the counter untouched; the charge path doesn't read it for those.
  if (plan.job_post_quota != null) {
    update.job_posts_remaining = Number(emp.job_posts_remaining ?? 0) + Number(plan.job_post_quota);
  }
  // unlocks_remaining is the COMBINED candidate-database-download counter.
  if (plan.unlock_quota != null) {
    update.unlocks_remaining = Number(emp.unlocks_remaining ?? 0) + Number(plan.unlock_quota);
  }
  // Applications are unlimited across all v3 tiers.
  update.applications_cap = null;

  await admin.from("employers").update(update).eq("id", emp.id);

  // Activating/renewing a plan un-hides any jobs hidden when a prior plan lapsed.
  await admin.from("jobs").update({ hidden_by_plan: false })
    .eq("employer_id", emp.id).eq("hidden_by_plan", true);

  // Referral: a referred employer's FIRST paid purchase credits their referrer.
  if (opts.paid !== false && Number(plan.price ?? 0) > 0) {
    await awardReferralOnFirstPurchase(admin, emp);
  }
}
