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
    // Pricing v2 — a candidate or employer buying a plan tier.
    case "plan_subscription": {
      await activatePlanSubscription(admin, plan, user_id);
      break;
    }
    // One-time ARC account activation fee. Stamped here rather than when the
    // partner submits their UTR: a QR payment is only real once an admin has
    // matched it against the bank statement, and this runs on that approval.
    case "arc_activation": {
      await admin
        .from("arc_profiles")
        .update({ activation_paid_at: new Date().toISOString(), activation_payment_id: pay.id })
        .eq("user_id", user_id);
      await admin.from("notifications").insert({
        user_id,
        title: "Activation payment received",
        message: "We've received your ₹299 activation payment. Your KYC documents are now with our team for verification.",
        notification_type: "system",
      });
      break;
    }
    case "profile_boost": {
      const days = plan.duration ?? 7;
      const start = new Date();
      const end = new Date(Date.now() + days * 86400 * 1000);
      await admin.from("profile_boosts").insert({
        candidate_id: user_id,
        boost_start: start.toISOString(),
        boost_end: end.toISOString(),
      });
      await admin
        .from("candidate_profiles")
        .update({ boost_status: true, boost_expiry: end.toISOString() })
        .eq("user_id", user_id);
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
    case "resume_generator":
    case "resume_analyzer":
    case "resume_service":
    case "interview_prep":
    case "career_boost_pack": {
      await admin.from("notifications").insert({
        user_id,
        title: `${plan.plan_name} activated`,
        message: `Your ${plan.plan_name} is now unlocked on your dashboard.`,
        notification_type: "system",
      });
      break;
    }
  }
}

// Pricing v2 — apply a tier purchase. Candidate and employer paths are wholly
// separate; nothing is shared between the two families.
async function activatePlanSubscription(admin: any, plan: any, userId: number) {
  if (plan.plan_type === "employer") {
    await grantEmployerPlan(admin, plan, userId);
  } else if (plan.plan_type === "candidate") {
    await grantCandidatePlan(admin, plan, userId);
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

export async function grantCandidatePlan(admin: any, plan: any, userId: number) {
  const { data: profile } = await admin.from("candidate_profiles").select("*").eq("user_id", userId).single();
  if (!profile) return;

  const update: Record<string, any> = { current_plan_id: plan.id };

  // Plan validity (v3): paid tiers carry `duration` in days → current_plan_expiry,
  // which every candidate entitlement check reads. NULL (Free / Assisted) = no
  // expiry. highlight_days, when present, is the lower-bounded highlight window.
  const validityDays = plan.duration ?? plan.highlight_days ?? null;
  update.current_plan_expiry = validityDays
    ? new Date(Date.now() + Number(validityDays) * 86400 * 1000).toISOString()
    : null;

  // Profile highlight duration (30/45 days) reuses boost_status/boost_expiry.
  if (plan.highlight_days) {
    const end = new Date(Date.now() + Number(plan.highlight_days) * 86400 * 1000);
    update.boost_status = true;
    update.boost_expiry = end.toISOString();
    await admin.from("profile_boosts").insert({
      candidate_id: userId,
      boost_start: new Date().toISOString(),
      boost_end: end.toISOString(),
      boost_level: plan.tier === "premium" ? "premium" : "basic",
    });
  }

  // Verified Candidate Badge (pro+). Paid = badge for now; a real phone+email
  // verification flow can supersede this later (it only ever sets, never clears).
  const flags = (plan.feature_flags ?? {}) as Record<string, unknown>;
  if (flags.verified_badge === true) update.verified = true;

  await admin.from("candidate_profiles").update(update).eq("user_id", userId);

  // Ops-only perks (Priority Interview / Assisted support / Fast interview): the
  // entitlement is real but fulfillment is manual. Queue a tracked request and
  // notify the team — no fake automation.
  const opsPerks: Array<[string, string]> = [
    ["priority_interview", "Priority interview scheduling"],
    ["assisted_support", "Assisted support"],
    ["fast_interview", "Fastest interview scheduling"],
  ];
  const requested = opsPerks.filter(([f]) => flags[f] === true);
  for (const [type] of requested) {
    await admin.from("candidate_assisted_requests").insert({
      candidate_id: userId, plan_id: plan.id, request_type: type, status: "open",
    });
  }
  if (requested.length) await notifyAdminsAssisted(admin, userId, plan, requested.map(([, label]) => label));

  await admin.from("notifications").insert({
    user_id: userId,
    title: `${plan.plan_name} plan activated`,
    message: plan.highlight_days
      ? `Your profile is now highlighted for ${plan.highlight_days} days, plus all ${plan.plan_name} features.`
      : `Your ${plan.plan_name} plan is now active.`,
    notification_type: "system",
  });
}

/** Notify all admins that a candidate's plan grants ops-fulfilled perks. */
async function notifyAdminsAssisted(admin: any, userId: number, plan: any, labels: string[]) {
  const { data: admins } = await admin.from("users").select("id").eq("role", "admin");
  const { data: cand } = await admin.from("users").select("name").eq("id", userId).maybeSingle();
  const who = cand?.name ?? `candidate #${userId}`;
  for (const a of admins ?? []) {
    await admin.from("notifications").insert({
      user_id: a.id,
      title: `Action needed: ${plan.plan_name} candidate`,
      message: `${who} bought ${plan.plan_name}. Please action: ${labels.join(", ")}.`,
      notification_type: "system",
    });
  }
}
