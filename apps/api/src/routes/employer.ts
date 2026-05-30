import { Router } from "express";
import { z } from "zod";
import { authJwt, requireRole } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import {
  EmployerProfileSchema, JobSchema, ApplicationActionSchema,
  ScheduleInterviewSchema,
} from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { recommendedCandidatesForJob } from "../services/matching";
import { notifyApplicationStatus } from "../services/notifications";

const r = Router();
r.use(authJwt, requireRole("employer"));

async function myEmployer(userId: number) {
  const { data, error } = await supabaseAdmin().from("employers").select("*").eq("user_id", userId).single();
  if (error || !data) throw new HttpError(404, "employer_not_found");
  return data;
}

r.get("/profile", async (req, res, next) => {
  try { res.json({ employer: await myEmployer(req.user!.id) }); } catch (e) { next(e); }
});

r.put("/profile", async (req, res, next) => {
  try {
    const input = EmployerProfileSchema.parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const { data } = await supabaseAdmin().from("employers").update(input).eq("id", emp.id).select().single();
    res.json({ employer: data });
  } catch (e) { next(e); }
});

r.post("/post-job", async (req, res, next) => {
  try {
    const input = JobSchema.parse(req.body);
    const emp = await myEmployer(req.user!.id);
    if (emp.credits < 1) throw new HttpError(402, "insufficient_credits");
    const admin = supabaseAdmin();
    const { data: job, error } = await admin.from("jobs").insert({
      employer_id: emp.id, ...input, status: "pending_approval",
    }).select().single();
    if (error) throw new HttpError(400, error.message);
    await admin.from("employers").update({ credits: emp.credits - 1 }).eq("id", emp.id);
    await admin.from("employer_credit_ledger").insert({ employer_id: emp.id, delta: -1, reason: "job_post", ref_id: job.id });
    res.status(201).json({ job });
  } catch (e) { next(e); }
});

r.put("/jobs/:id", async (req, res, next) => {
  try {
    const input = JobSchema.partial().parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const { data } = await supabaseAdmin().from("jobs").update(input).eq("id", req.params.id).eq("employer_id", emp.id).select().single();
    res.json({ job: data });
  } catch (e) { next(e); }
});

r.delete("/jobs/:id", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    await supabaseAdmin().from("jobs").delete().eq("id", req.params.id).eq("employer_id", emp.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.put("/jobs/:id/close", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    await supabaseAdmin().from("jobs").update({ status: "closed" }).eq("id", req.params.id).eq("employer_id", emp.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.get("/jobs", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const { data } = await supabaseAdmin().from("jobs").select("*").eq("employer_id", emp.id).order("created_at", { ascending: false });
    res.json({ jobs: data });
  } catch (e) { next(e); }
});

r.get("/applications/:job_id", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    // Verify job belongs to employer
    const { data: job } = await supabaseAdmin().from("jobs").select("id").eq("id", req.params.job_id).eq("employer_id", emp.id).single();
    if (!job) throw new HttpError(404, "job_not_found");
    const { data } = await supabaseAdmin()
      .from("applications")
      .select("*, users!applications_candidate_id_fkey(id, name, email, mobile), candidate_profiles:users!applications_candidate_id_fkey(candidate_profiles(*))")
      .eq("job_id", req.params.job_id)
      .order("applied_date", { ascending: false });
    res.json({ applications: data });
  } catch (e) { next(e); }
});

async function updateAppStatus(applicationId: number, status: string) {
  const admin = supabaseAdmin();
  const { data } = await admin.from("applications").update({ application_status: status, updated_at: new Date().toISOString() }).eq("id", applicationId).select().single();
  if (data) await notifyApplicationStatus(data.id, status);
  return data;
}

r.post("/shortlist", async (req, res, next) => {
  try { const { application_id } = ApplicationActionSchema.parse(req.body); res.json({ application: await updateAppStatus(application_id, "shortlisted") }); } catch (e) { next(e); }
});
r.post("/reject", async (req, res, next) => {
  try { const { application_id } = ApplicationActionSchema.parse(req.body); res.json({ application: await updateAppStatus(application_id, "rejected") }); } catch (e) { next(e); }
});
r.post("/hire", async (req, res, next) => {
  try { const { application_id } = ApplicationActionSchema.parse(req.body); res.json({ application: await updateAppStatus(application_id, "hired") }); } catch (e) { next(e); }
});

r.post("/schedule-interview", async (req, res, next) => {
  try {
    const input = ScheduleInterviewSchema.parse(req.body);
    const admin = supabaseAdmin();
    const { data } = await admin.from("interviews").insert({
      application_id: input.application_id,
      candidate_id: input.candidate_id,
      scheduled_at: input.date,
      mode: input.mode, location: input.location, link: input.link,
    }).select().single();
    await admin.from("applications").update({ application_status: "shortlisted" }).eq("id", input.application_id);
    await notifyApplicationStatus(input.application_id, "interview", { date: input.date, mode: input.mode });
    res.status(201).json({ interview: data });
  } catch (e) { next(e); }
});

r.get("/recommended-candidates/:job_id", async (req, res, next) => {
  try { res.json({ results: await recommendedCandidatesForJob(Number(req.params.job_id)) }); } catch (e) { next(e); }
});

r.get("/search-candidates", async (req, res, next) => {
  try {
    const { skills, location, min_exp } = z.object({
      skills: z.string().optional(), location: z.string().optional(), min_exp: z.coerce.number().optional(),
    }).parse(req.query);
    let q = supabaseAdmin().from("candidate_profiles")
      .select("*, users!inner(id, name, email)")
      .order("boost_status", { ascending: false })
      .order("profile_score", { ascending: false })
      .limit(50);
    if (location) q = q.ilike("current_location", `%${location}%`);
    if (min_exp !== undefined) q = q.gte("experience_years", min_exp);
    if (skills) q = q.contains("skills", skills.split(","));
    const { data } = await q;
    res.json({ candidates: data });
  } catch (e) { next(e); }
});

r.post("/message", async (req, res, next) => {
  try {
    const { candidate_id, message } = z.object({ candidate_id: z.number().int(), message: z.string() }).parse(req.body);
    await supabaseAdmin().from("notifications").insert({
      user_id: candidate_id, title: "Message from recruiter", message, notification_type: "system",
    });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
