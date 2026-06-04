import { supabaseAdmin } from "../lib/supabase";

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

export async function grantEmployerPlan(admin: any, plan: any, userId: number) {
  const { data: emp } = await admin.from("employers").select("*").eq("user_id", userId).single();
  if (!emp) return;

  const update: Record<string, any> = { current_plan_id: plan.id };
  if (plan.is_credit_based) {
    // Credit tiers (Smart/Corporate): grant a credit balance to spend per the
    // cost table. No job-post/unlock quotas, applications uncapped.
    update.credits = Number(emp.credits ?? 0) + Number(plan.credits ?? 0);
    update.applications_cap = null;
  } else {
    // Quota tiers (Basic/Standard/Most Popular): top up the counters. Free tier
    // and Assisted Hiring grant nothing. NO expiry is written (requirement).
    update.job_posts_remaining = Number(emp.job_posts_remaining ?? 0) + Number(plan.job_post_quota ?? 0);
    update.unlocks_remaining = Number(emp.unlocks_remaining ?? 0) + Number(plan.unlock_quota ?? 0);
    update.cv_downloads_remaining = Number(emp.cv_downloads_remaining ?? 0) + Number(plan.cv_download_quota ?? 0);
    // application cap = best (highest) the employer currently holds; NULL = unlimited.
    if (plan.application_quota != null) {
      update.applications_cap = emp.applications_cap == null
        ? plan.application_quota
        : Math.max(emp.applications_cap, plan.application_quota);
    }
  }
  await admin.from("employers").update(update).eq("id", emp.id);

  if (plan.is_credit_based && plan.credits) {
    await admin.from("employer_credit_ledger").insert({
      employer_id: emp.id, delta: Number(plan.credits), reason: "plan_purchase",
    });
  }
}

export async function grantCandidatePlan(admin: any, plan: any, userId: number) {
  const { data: profile } = await admin.from("candidate_profiles").select("*").eq("user_id", userId).single();
  if (!profile) return;

  const update: Record<string, any> = { current_plan_id: plan.id };
  // Profile highlight duration (15/30/45 days) reuses boost_status/boost_expiry.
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
  await admin.from("candidate_profiles").update(update).eq("user_id", userId);

  await admin.from("notifications").insert({
    user_id: userId,
    title: `${plan.plan_name} plan activated`,
    message: plan.highlight_days
      ? `Your profile is now highlighted for ${plan.highlight_days} days, plus all ${plan.plan_name} features.`
      : `Your ${plan.plan_name} plan is now active.`,
    notification_type: "system",
  });
}
