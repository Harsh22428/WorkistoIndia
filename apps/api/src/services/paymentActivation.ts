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
