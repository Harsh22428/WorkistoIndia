import { Router } from "express";
import { z } from "zod";
import { authJwt, requireRole } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import {
  EmployerProfileSchema, JobSchema, JobUpdateSchema, ApplicationActionSchema,
  ScheduleInterviewSchema, UnlockContactSchema, DownloadCvSchema,
} from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { recommendedCandidatesForJob } from "../services/matching";
import { geocodeLocation } from "../services/geocode";
import { notifyApplicationStatus } from "../services/notifications";
import {
  chargeEmployer, refundEmployer, resolveEmployerPlan, planHasFeature, maskContact,
} from "../services/entitlements";
import { resolveResumeUrl } from "../lib/storage";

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
    const admin = supabaseAdmin();
    // Insert first so the charge ledger can reference the job id (enables a
    // clean refund if an admin later rejects the post). If the charge fails for
    // lack of quota/credits, remove the just-created row and surface 402.
    const { data: job, error } = await admin.from("jobs").insert({
      employer_id: emp.id, ...input, status: "pending_approval",
    }).select().single();
    if (error) throw new HttpError(400, error.message);
    try {
      await chargeEmployer(admin, emp.id, "job_post", job.id);
    } catch (chargeErr) {
      await admin.from("jobs").delete().eq("id", job.id);
      throw chargeErr;
    }
    // Geocode asynchronously — don't block the response
    geocodeLocation(input.location).then((coords) => {
      if (coords) admin.from("jobs").update({ lat: coords.lat, lng: coords.lng }).eq("id", job.id);
    }).catch(() => {});
    res.status(201).json({ job });
  } catch (e) { next(e); }
});

// Pricing v2 — current plan + remaining entitlements for dashboard display.
r.get("/entitlements", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const plan = await resolveEmployerPlan(admin, emp);
    res.json({
      plan: plan ? { id: plan.id, name: (plan as any).plan_name, tier: plan.tier, is_credit_based: plan.is_credit_based } : null,
      credits: emp.credits ?? 0,
      job_posts_remaining: emp.job_posts_remaining ?? 0,
      unlocks_remaining: emp.unlocks_remaining ?? 0,
      cv_downloads_remaining: emp.cv_downloads_remaining ?? 0,
      applications_cap: emp.applications_cap ?? null,
      features: plan?.feature_flags ?? {},
    });
  } catch (e) { next(e); }
});

// Pricing v2 — pay (quota or 1 credit) to reveal a candidate's phone/email.
// Idempotent: re-unlocking the same candidate is free and never re-charges.
r.post("/unlock-contact", async (req, res, next) => {
  try {
    const { candidate_id } = UnlockContactSchema.parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();

    const { data: already } = await admin
      .from("contact_unlocks")
      .select("id").eq("employer_id", emp.id).eq("candidate_id", candidate_id).maybeSingle();

    if (!already) {
      const charge = await chargeEmployer(admin, emp.id, "number_unlock", candidate_id);
      const { error } = await admin.from("contact_unlocks").insert({
        employer_id: emp.id, candidate_id, cost_credits: charge.cost, source: charge.source,
      });
      // Lost a race to a concurrent unlock — refund, the row already exists.
      if (error && (error as { code?: string }).code === "23505") {
        await refundEmployer(admin, emp.id, "number_unlock", charge.source);
      } else if (error) {
        await refundEmployer(admin, emp.id, "number_unlock", charge.source);
        throw new HttpError(400, error.message);
      }
    }

    const { data: u } = await admin.from("users").select("name, email, mobile").eq("id", candidate_id).single();
    res.json({ contact: { name: u?.name ?? null, email: u?.email ?? null, mobile: u?.mobile ?? null } });
  } catch (e) { next(e); }
});

// Pricing v2 — download a candidate's CV. Requires the contact to be unlocked
// first, then charges the CV quota/credits and returns a short-lived signed URL.
r.post("/download-cv", async (req, res, next) => {
  try {
    const { candidate_id } = DownloadCvSchema.parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();

    const { data: unlocked } = await admin
      .from("contact_unlocks")
      .select("id").eq("employer_id", emp.id).eq("candidate_id", candidate_id).maybeSingle();
    if (!unlocked) throw new HttpError(403, "unlock_contact_first");

    const { data: resume } = await admin
      .from("resumes").select("resume_file").eq("user_id", candidate_id)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!resume?.resume_file) throw new HttpError(404, "no_resume");

    // Charge once per (employer, candidate); subsequent downloads are free.
    const { data: prior } = await admin
      .from("cv_downloads")
      .select("id").eq("employer_id", emp.id).eq("candidate_id", candidate_id).maybeSingle();
    if (!prior) {
      const charge = await chargeEmployer(admin, emp.id, "cv_download", candidate_id);
      await admin.from("cv_downloads").insert({
        employer_id: emp.id, candidate_id, cost_credits: charge.cost,
      });
    }

    const url = await resolveResumeUrl(resume.resume_file);
    res.json({ url });
  } catch (e) { next(e); }
});

// Pricing v2 — Direct Shortlist Queue (gated: Corporate / candidate-Premium).
r.get("/shortlist-queue/:job_id", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const plan = await resolveEmployerPlan(admin, emp);
    if (!planHasFeature(plan, "direct_shortlist")) throw new HttpError(403, "feature_not_in_plan");
    // Verify the job belongs to this employer before ranking its candidates.
    const { data: job } = await admin.from("jobs").select("id").eq("id", req.params.job_id).eq("employer_id", emp.id).single();
    if (!job) throw new HttpError(404, "job_not_found");
    res.json({ results: await recommendedCandidatesForJob(Number(req.params.job_id)) });
  } catch (e) { next(e); }
});

r.put("/jobs/:id", async (req, res, next) => {
  try {
    const input = JobUpdateSchema.parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const { data } = await admin.from("jobs").update(input).eq("id", req.params.id).eq("employer_id", emp.id).select().single();
    if (input.location && data) {
      geocodeLocation(input.location).then((coords) => {
        if (coords) admin.from("jobs").update({ lat: coords.lat, lng: coords.lng }).eq("id", data.id);
      }).catch(() => {});
    }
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
    const admin = supabaseAdmin();
    // Verify job belongs to employer
    const { data: job } = await admin.from("jobs").select("id").eq("id", req.params.job_id).eq("employer_id", emp.id).single();
    if (!job) throw new HttpError(404, "job_not_found");
    const { data } = await admin
      .from("applications")
      .select("*, users!applications_candidate_id_fkey(id, name, email, mobile), candidate_profiles:users!applications_candidate_id_fkey(candidate_profiles(*))")
      .eq("job_id", req.params.job_id)
      .order("applied_date", { ascending: false });

    // Contact details are PII. Reveal phone/email ONLY for candidates this
    // employer has paid to unlock; everyone else is masked. This is enforced
    // server-side so the frontend literally never receives locked data.
    const apps = data ?? [];
    const candidateIds = apps.map((a: any) => a.users?.id).filter(Boolean);
    const unlocked = new Set<number>();
    if (candidateIds.length) {
      const { data: rows } = await admin
        .from("contact_unlocks")
        .select("candidate_id").eq("employer_id", emp.id).in("candidate_id", candidateIds);
      (rows ?? []).forEach((r: any) => unlocked.add(r.candidate_id));
    }
    const masked = apps.map((a: any) => {
      const cid = a.users?.id;
      const isUnlocked = cid != null && unlocked.has(cid);
      const hasResume = !!a.candidate_profiles?.candidate_profiles?.[0]?.resume_id;
      return {
        ...a,
        unlocked: isUnlocked,
        has_resume: hasResume,
        users: a.users && {
          id: a.users.id,
          name: a.users.name,
          email: isUnlocked ? a.users.email : maskContact(a.users.email),
          mobile: isUnlocked ? a.users.mobile : maskContact(a.users.mobile),
        },
      };
    });
    res.json({ applications: masked });
  } catch (e) { next(e); }
});

// Ownership guard: the application must belong to a job owned by this employer.
// Without this, any employer could act on another employer's applications (IDOR).
async function assertEmployerOwnsApplication(applicationId: number, employerId: number) {
  const admin = supabaseAdmin();
  const { data: app } = await admin.from("applications").select("id, job_id").eq("id", applicationId).maybeSingle();
  if (!app) throw new HttpError(404, "application_not_found");
  const { data: job } = await admin.from("jobs").select("employer_id").eq("id", app.job_id).maybeSingle();
  if (!job || job.employer_id !== employerId) throw new HttpError(403, "forbidden");
}

async function updateAppStatus(applicationId: number, status: string, employerId: number) {
  await assertEmployerOwnsApplication(applicationId, employerId);
  const admin = supabaseAdmin();
  const { data } = await admin.from("applications").update({ application_status: status, updated_at: new Date().toISOString() }).eq("id", applicationId).select().single();
  if (data) await notifyApplicationStatus(data.id, status);
  return data;
}

r.post("/shortlist", async (req, res, next) => {
  try { const { application_id } = ApplicationActionSchema.parse(req.body); const emp = await myEmployer(req.user!.id); res.json({ application: await updateAppStatus(application_id, "shortlisted", emp.id) }); } catch (e) { next(e); }
});
r.post("/reject", async (req, res, next) => {
  try { const { application_id } = ApplicationActionSchema.parse(req.body); const emp = await myEmployer(req.user!.id); res.json({ application: await updateAppStatus(application_id, "rejected", emp.id) }); } catch (e) { next(e); }
});
r.post("/hire", async (req, res, next) => {
  try { const { application_id } = ApplicationActionSchema.parse(req.body); const emp = await myEmployer(req.user!.id); res.json({ application: await updateAppStatus(application_id, "hired", emp.id) }); } catch (e) { next(e); }
});

r.post("/schedule-interview", async (req, res, next) => {
  try {
    const input = ScheduleInterviewSchema.parse(req.body);
    const emp = await myEmployer(req.user!.id);
    await assertEmployerOwnsApplication(input.application_id, emp.id);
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
  try {
    const emp = await myEmployer(req.user!.id);
    const jobId = Number(req.params.job_id);
    if (!Number.isInteger(jobId)) throw new HttpError(400, "invalid_job_id");
    const { data: job } = await supabaseAdmin().from("jobs").select("employer_id").eq("id", jobId).maybeSingle();
    if (!job || job.employer_id !== emp.id) throw new HttpError(403, "forbidden");
    res.json({ results: await recommendedCandidatesForJob(jobId) });
  } catch (e) { next(e); }
});

r.get("/search-candidates", async (req, res, next) => {
  try {
    const { skills, location, min_exp } = z.object({
      skills: z.string().optional(), location: z.string().optional(), min_exp: z.coerce.number().optional(),
    }).parse(req.query);
    // Explicit safe column list — never select("*") here. The full row would
    // leak internal fields (credits/current_plan_id/boost internals). Contact
    // details stay behind the paid unlock flow.
    let q = supabaseAdmin().from("candidate_profiles")
      .select("id, user_id, education, experience_years, skills, current_location, preferred_location, expected_salary, profile_score, boost_status, verified, users!inner(id, name)")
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
    const { candidate_id, message } = z.object({
      candidate_id: z.number().int(),
      message: z.string().min(1).max(1000),
    }).parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    // Relationship guard: only message candidates who applied to one of this
    // employer's jobs — prevents arbitrary spam/phishing to any user id.
    const { data: jobs } = await admin.from("jobs").select("id").eq("employer_id", emp.id);
    const jobIds = (jobs ?? []).map((j: any) => j.id);
    const { data: app } = jobIds.length
      ? await admin.from("applications").select("id").eq("candidate_id", candidate_id).in("job_id", jobIds).limit(1).maybeSingle()
      : { data: null };
    if (!app) throw new HttpError(403, "no_relationship");
    await admin.from("notifications").insert({
      user_id: candidate_id, title: "Message from recruiter", message, notification_type: "system",
    });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
