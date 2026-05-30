import { Router } from "express";
import { z } from "zod";
import { authJwt, requireAdmin } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import {
  VerifyEmployerSchema, BanUserSchema, ApproveJobSchema, FeatureJobSchema,
} from "@workisto/shared";

const r = Router();
r.use(authJwt, requireAdmin());

// Semantic admin audit → unified activity_log (single source of truth for the
// /superadmin console). Replaces the legacy admin_activity_log writes.
async function logAdmin(adminId: number, action: string, targetType: string, targetId: number, meta?: any) {
  await supabaseAdmin().from("activity_log").insert({
    actor_id: adminId,
    actor_role: "admin",
    action: `admin.${action}`,
    target_type: targetType,
    target_id: targetId,
    meta,
  });
}

r.get("/dashboard", async (_req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const [{ count: candidates }, { count: employers }, { count: jobs }, { count: applications }, revenueQ, hiresQ] = await Promise.all([
      admin.from("users").select("*", { count: "exact", head: true }).eq("role", "candidate"),
      admin.from("users").select("*", { count: "exact", head: true }).eq("role", "employer"),
      admin.from("jobs").select("*", { count: "exact", head: true }).eq("status", "active"),
      admin.from("applications").select("*", { count: "exact", head: true }),
      admin.from("payments").select("amount").eq("payment_status", "success"),
      admin.from("applications").select("*", { count: "exact", head: true }).eq("application_status", "hired"),
    ]);
    const revenue = (revenueQ.data ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
    res.json({ candidates, employers, active_jobs: jobs, applications, revenue, hires: hiresQ.count });
  } catch (e) { next(e); }
});

r.get("/users", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("users").select("*, candidate_profiles(profile_score, skills, current_location)").eq("role", "candidate").order("created_at", { ascending: false }).limit(500);
    res.json({ users: data });
  } catch (e) { next(e); }
});

r.get("/employers", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("employers").select("*, users(name, email, mobile)").order("created_at", { ascending: false });
    res.json({ employers: data });
  } catch (e) { next(e); }
});

r.get("/jobs", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("jobs").select("*, employers(company_name)").order("created_at", { ascending: false }).limit(500);
    res.json({ jobs: data });
  } catch (e) { next(e); }
});

r.get("/applications", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("applications").select("*, jobs(job_title), users!applications_candidate_id_fkey(name, email)").order("applied_date", { ascending: false }).limit(500);
    res.json({ applications: data });
  } catch (e) { next(e); }
});

r.get("/payments", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("payments").select("*, users(name, email)").order("created_at", { ascending: false }).limit(500);
    res.json({ payments: data });
  } catch (e) { next(e); }
});

r.post("/verify-employer", async (req, res, next) => {
  try {
    const { employer_id } = VerifyEmployerSchema.parse(req.body);
    await supabaseAdmin().from("employers").update({ verification_status: "verified" }).eq("id", employer_id);
    await logAdmin(req.user!.id, "verify_employer", "employer", employer_id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/ban-user", async (req, res, next) => {
  try {
    const { user_id, reason } = BanUserSchema.parse(req.body);
    await supabaseAdmin().from("users").update({ status: "suspended" }).eq("id", user_id);
    await logAdmin(req.user!.id, "ban_user", "user", user_id, { reason });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/delete-user", async (req, res, next) => {
  try {
    const { user_id } = z.object({ user_id: z.number().int() }).parse(req.body);
    await supabaseAdmin().from("users").delete().eq("id", user_id);
    await logAdmin(req.user!.id, "delete_user", "user", user_id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/approve-job", async (req, res, next) => {
  try {
    const { job_id } = ApproveJobSchema.parse(req.body);
    await supabaseAdmin().from("jobs").update({ status: "active", approved_at: new Date().toISOString() }).eq("id", job_id);
    await logAdmin(req.user!.id, "approve_job", "job", job_id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/feature-job", async (req, res, next) => {
  try {
    const input = FeatureJobSchema.parse(req.body);
    const start = new Date();
    const end = new Date(Date.now() + input.duration_days * 86400 * 1000);
    await supabaseAdmin().from("job_features").insert({
      job_id: input.job_id, feature_start: start.toISOString(), feature_end: end.toISOString(), feature_type: input.feature_type,
    });
    await supabaseAdmin().from("jobs").update({ featured_status: true }).eq("id", input.job_id);
    await logAdmin(req.user!.id, "feature_job", "job", input.job_id, input);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.put("/services/:id", async (req, res, next) => {
  try {
    const input = z.object({ price: z.number().optional(), active: z.boolean().optional(), features: z.array(z.string()).optional() }).parse(req.body);
    const { data } = await supabaseAdmin().from("plans").update(input).eq("id", req.params.id).select().single();
    await logAdmin(req.user!.id, "update_plan", "plan", Number(req.params.id), input);
    res.json({ plan: data });
  } catch (e) { next(e); }
});

r.get("/activity-log", async (_req, res, next) => {
  try {
    // Admin-scoped slice of the unified activity_log. (No FK embed: activity_log
    // intentionally has no users FK so the trail survives user deletion.)
    const { data } = await supabaseAdmin()
      .from("activity_log")
      .select("*")
      .eq("actor_role", "admin")
      .order("created_at", { ascending: false })
      .limit(500);
    res.json({ log: data });
  } catch (e) { next(e); }
});

// Trigger cron manually (dev/admin)
r.post("/jobs/run/:key", async (req, res, next) => {
  try {
    const { runCronByKey } = await import("../jobs");
    const result = await runCronByKey(req.params.key);
    res.json({ ok: true, result });
  } catch (e) { next(e); }
});

export default r;
