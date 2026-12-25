import { Router } from "express";
import multer from "multer";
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
  chargeEmployer, refundEmployer, resolveEmployerPlan, planHasFeature, maskContact, isPlanExpired,
} from "../services/entitlements";
import { grantEmployerPlan } from "../services/paymentActivation";
import { REFERRAL_REDEEM_COST, referralCodeFor } from "../services/referral";
import { resolveResumeUrl, companyLogosBucket, companyLogoPublicUrl } from "../lib/storage";

const r = Router();
r.use(authJwt, requireRole("employer"));

const LOGO_MIMES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  // Rejected files arrive as no file → the handler returns image_required.
  fileFilter: (_req, file, cb) => cb(null, LOGO_MIMES.includes(file.mimetype)),
});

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

// Company logo upload. Employers used to paste a logo URL, which was easy to
// get wrong and impossible to trust; now they upload the file and we own the
// URL. The logos bucket is public (see setup-storage.mjs) because the logo is
// rendered on public job listings, so we store the public URL straight into
// employers.company_logo and every existing consumer keeps working.
r.post("/logo-upload", uploadLogo.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "image_required");
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const ext =
      req.file.mimetype === "image/png" ? "png"
      : req.file.mimetype === "image/webp" ? "webp"
      : req.file.mimetype === "image/svg+xml" ? "svg"
      : "jpg";
    const path = `${emp.id}/${Date.now()}.${ext}`;
    const { error: upErr } = await admin.storage.from(companyLogosBucket()).upload(path, req.file.buffer, {
      contentType: req.file.mimetype, upsert: true,
    });
    if (upErr) throw new HttpError(400, upErr.message);

    const company_logo = companyLogoPublicUrl(path);
    const { error } = await admin.from("employers").update({ company_logo }).eq("id", emp.id);
    if (error) throw new HttpError(400, error.message);
    res.status(201).json({ company_logo });
  } catch (e) { next(e); }
});

r.delete("/logo", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const { error } = await supabaseAdmin().from("employers").update({ company_logo: null }).eq("id", emp.id);
    if (error) throw new HttpError(400, error.message);
    res.json({ ok: true });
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
    if (error) {
      const capacityError = ["active_job_limit_reached", "plan_expired"].includes(error.message);
      throw new HttpError(capacityError ? 402 : 400, error.message);
    }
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

// Pricing v3 — current plan + remaining entitlements for dashboard display.
r.get("/entitlements", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const plan = await resolveEmployerPlan(admin, emp);
    const expired = isPlanExpired(emp);
    // Unlimited-post tiers (Smart/Corporate) leave job_post_quota NULL.
    const unlimitedPosts = !!plan && plan.job_post_quota == null && plan.tier !== "free";
    res.json({
      plan: plan ? { id: plan.id, name: (plan as any).plan_name, tier: plan.tier } : null,
      plan_expiry: emp.current_plan_expiry ?? null,
      plan_expired: expired,
      active_job_limit: plan?.active_job_limit ?? 1,
      unlimited_posts: unlimitedPosts,
      job_posts_remaining: unlimitedPosts ? null : (emp.job_posts_remaining ?? 0),
      // Combined candidate-database-download counter (number + CV together).
      downloads_remaining: emp.unlocks_remaining ?? 0,
      unlocks_remaining: emp.unlocks_remaining ?? 0, // back-compat alias
      referral_credits: emp.referral_credits ?? 0,
      features: plan?.feature_flags ?? {},
    });
  } catch (e) { next(e); }
});

// Pricing v3 — employer referral program. Returns the employer's share code,
// referral-credit balance, redeem options, and how many referrals have paid out.
r.get("/referral", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    // Lazily backfill the share code for employers created before v3.
    let code = emp.referral_code as string | null;
    if (!code) {
      code = referralCodeFor(emp.id);
      await admin.from("employers").update({ referral_code: code }).eq("id", emp.id);
    }
    const { count: qualified } = await admin
      .from("employer_referrals")
      .select("id", { count: "exact", head: true })
      .eq("referrer_employer_id", emp.id);
    // Build redeem options against live plan rows (price/validity for display).
    const tiers = Object.keys(REFERRAL_REDEEM_COST);
    const { data: plans } = await admin
      .from("plans")
      .select("id, plan_name, tier, price, list_price, duration")
      .eq("plan_type", "employer")
      .in("tier", tiers)
      .eq("active", true);
    const options = (plans ?? []).map((p: any) => ({
      plan_id: p.id, name: p.plan_name, tier: p.tier,
      cost_credits: REFERRAL_REDEEM_COST[p.tier], duration: p.duration,
    })).sort((a: any, b: any) => a.cost_credits - b.cost_credits);
    res.json({
      referral_code: code,
      referral_credits: emp.referral_credits ?? 0,
      successful_referrals: qualified ?? 0,
      credits_per_referral: 10,
      redeem_options: options,
    });
  } catch (e) { next(e); }
});

// Pricing v3 — activate a zero-price plan (the free Trial) without payment.
// Guards: must be an employer plan with price 0 and not contact-sales, and not
// already the employer's active (non-expired) plan (prevents re-arming the
// trial endlessly).
r.post("/activate-free-plan", async (req, res, next) => {
  try {
    const { plan_id } = z.object({ plan_id: z.number().int() }).parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const { data: plan } = await admin
      .from("plans").select("*").eq("id", plan_id).eq("plan_type", "employer").eq("active", true).maybeSingle();
    if (!plan) throw new HttpError(404, "plan_not_found");
    if (Number(plan.price ?? 0) !== 0 || plan.is_contact_sales) throw new HttpError(400, "not_a_free_plan");
    const stillActive = emp.current_plan_id === plan.id && !isPlanExpired(emp);
    if (stillActive) throw new HttpError(400, "plan_already_active");
    await grantEmployerPlan(admin, plan, req.user!.id, { paid: false });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Pricing v3 — redeem accumulated referral credits for a whole plan. Spends in
// fixed tier blocks (Standard 30 / Most Popular 60 / Smart 90 / Corporate 150);
// leftover credits stay in the wallet.
r.post("/redeem-referral", async (req, res, next) => {
  try {
    const { tier } = z.object({ tier: z.enum(["premium_post", "standard", "most_popular", "smart", "corporate"]) }).parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const cost = REFERRAL_REDEEM_COST[tier];
    if (tier === "premium_post") {
      const { data, error } = await admin.rpc("redeem_premium_post", { p_employer: emp.id });
      if (error) throw error;
      if (data == null) throw new HttpError(409, "premium_redemption_unavailable");
      res.json({ ok: true, redeemed: tier, credits_spent: cost, referral_credits: data });
      return;
    }
    const balance = Number(emp.referral_credits ?? 0);
    if (balance < cost) throw new HttpError(402, "insufficient_referral_credits");

    const { data: plan } = await admin
      .from("plans").select("*").eq("plan_type", "employer").eq("tier", tier).eq("active", true).maybeSingle();
    if (!plan) throw new HttpError(404, "plan_not_found");

    // Deduct first, then grant. Grant is a redemption (paid:false) so it never
    // re-triggers a referral award for this employer.
    await admin.from("employers").update({ referral_credits: balance - cost }).eq("id", emp.id);
    await admin.from("referral_redemptions").insert({
      employer_id: emp.id, plan_id: plan.id, credits_spent: cost,
    });
    await grantEmployerPlan(admin, plan, req.user!.id, { paid: false });

    res.json({ ok: true, redeemed: tier, credits_spent: cost, referral_credits: balance - cost });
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

    // v3 combined-download model: unlocking the contact already consumed the
    // candidate-database-download quota AND granted the CV. So the CV download
    // itself is free here — we only record it (once) for audit.
    const { data: prior } = await admin
      .from("cv_downloads")
      .select("id").eq("employer_id", emp.id).eq("candidate_id", candidate_id).maybeSingle();
    if (!prior) {
      await admin.from("cv_downloads").insert({
        employer_id: emp.id, candidate_id, cost_credits: 0,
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
    const resubmit = req.query.resubmit === "1";
    let edit = admin.from("jobs").update(resubmit ? { ...input, status: "pending_approval", rejection_reason: null } : input)
      .eq("id", req.params.id).eq("employer_id", emp.id);
    edit = resubmit ? edit.eq("status", "closed").not("rejection_reason", "is", null) : edit.is("rejection_reason", null);
    const { data, error } = await edit.select().single();
    if (error) {
      const code = error.code === "PGRST116" ? 404
        : resubmit && /active_job_limit_reached|plan_expired/.test(error.message) ? 402
        : 400;
      throw new HttpError(code, error.code === "PGRST116" ? "Job not found" : error.message);
    }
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
    const { data, error } = await supabaseAdmin().from("jobs")
      .select("*, job_candidate_views(count)").eq("employer_id", emp.id).order("created_at", { ascending: false });
    if (error) throw error;
    const jobs = data.map(({ job_candidate_views, ...job }) => ({ ...job, candidate_view_count: job_candidate_views?.[0]?.count ?? 0 }));
    res.json({ jobs });
  } catch (e) { next(e); }
});

r.get("/applications/:job_id", async (req, res, next) => {
  try {
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    // Verify job belongs to employer
    const { data: job } = await admin.from("jobs").select("id").eq("id", req.params.job_id).eq("employer_id", emp.id).single();
    if (!job) throw new HttpError(404, "job_not_found");
    const { data, error } = await admin
      .from("applications")
      .select("*, interviews(id,scheduled_at,attendance), users!applications_candidate_id_fkey(id, name, email, mobile), candidate_profiles:users!applications_candidate_id_fkey(candidate_profiles(*))")
      .eq("job_id", req.params.job_id)
      // Direct Shortlist Queue: premium applicants (priority=true) surface first.
      .order("priority", { ascending: false })
      .order("applied_date", { ascending: false });

    if (error) throw error;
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
      const cp = a.candidate_profiles?.candidate_profiles?.[0] ?? null;
      const hasResume = !!cp?.resume_id;
      // Non-PII basics are visible to the employer even before unlocking, so they
      // can judge a candidate's skills/experience before paying to reveal contact.
      const profile = cp && {
        skills: cp.skills ?? [],
        experience_years: cp.experience_years ?? null,
        education: cp.education ?? null,
        current_location: cp.current_location ?? null,
        preferred_location: cp.preferred_location ?? null,
        preferred_locations: cp.preferred_locations ?? [],
        expected_salary: cp.expected_salary ?? null,
        profile_score: cp.profile_score ?? null,
        verified: cp.verified ?? false,
      };
      return {
        ...a,
        unlocked: isUnlocked,
        has_resume: hasResume,
        profile,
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
  const change = admin.from("applications").update({ application_status: status, updated_at: new Date().toISOString() }).eq("id", applicationId);
  const { data, error } = await (status === "viewed" ? change.eq("application_status", "applied") : change.neq("application_status", status)).select().maybeSingle();
  if (error) throw error;
  if (data) await notifyApplicationStatus(data.id, status, {}, data.updated_at);
  if (!data) {
    const previous = await admin.from("applications").select("*").eq("id", applicationId).single();
    if (previous.error) throw previous.error;
    if (previous.data?.application_status === status) await notifyApplicationStatus(applicationId, status, {}, previous.data.updated_at);
    return previous.data;
  }
  return data;
}

r.post("/applications/:id/viewed", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.coerce.number().int().positive().safe() }).parse(req.params);
    const employer = await myEmployer(req.user!.id);
    const application = await updateAppStatus(id, "viewed", employer.id);
    if (application?.candidate_id) {
      const viewedOn = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const { error } = await supabaseAdmin().from("profile_views").upsert({ candidate_id: application.candidate_id, viewer_id: req.user!.id, viewed_on: viewedOn }, { onConflict: "candidate_id,viewer_id,viewed_on", ignoreDuplicates: true });
      if (error) throw error;
    }
    res.json({ application });
  } catch (error) { next(error); }
});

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
    const admin = supabaseAdmin();
    const scheduledAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(input.date) ? `${input.date}+05:30` : input.date;
    const { data: result, error } = await admin.rpc("record_candidate_interview", {
      p_employer_id: emp.id,
      p_application_id: input.application_id,
      p_details: { scheduled_at: scheduledAt, mode: input.mode, location: input.location || null, link: input.link, documents_to_bring: input.documents_to_bring, instructions: input.instructions, share_contact: input.share_contact },
    });
    if (error) throw error;
    if (result?.error === "application_not_found") throw new HttpError(404, result.error);
    if (result?.error === "application_not_eligible") throw new HttpError(409, result.error);
    const data = result?.interview;
    if (!data) throw new Error("record_candidate_interview returned no interview");
    if (result.shortlisted_at) {
      await notifyApplicationStatus(input.application_id, "shortlisted", {}, result.shortlisted_at);
    }
    // Store the full interview details in the notification meta so the candidate
    // can open it and actually reach the interview (join link / venue / mode).
    const modeLabel = input.mode === "online" ? "Online" : input.mode === "phone" ? "Phone call" : "In-person";
    const whenLabel = new Date(data.scheduled_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
    const details = [modeLabel, input.location, input.link].filter(Boolean).join(" · ");
    await notifyApplicationStatus(input.application_id, "interview", {
      date: whenLabel,
      mode: input.mode,
      mode_label: modeLabel,
      location: input.location ?? null,
      link: input.link ?? null,
      details,
      application_id: input.application_id,
      interview_id: data.id,
    });
    res.status(201).json({ interview: data });
  } catch (e) { next(e); }
});

r.patch("/interviews/:id/contact", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.coerce.number().int().positive().safe() }).parse(req.params);
    const { share_contact } = z.object({ share_contact: z.boolean() }).parse(req.body);
    const employer = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();
    const { data: row, error: lookupError } = await admin.from("interviews").select("application_id").eq("id", id).maybeSingle();
    if (lookupError) throw lookupError;
    if (!row) throw new HttpError(404, "interview_not_found");
    await assertEmployerOwnsApplication(row.application_id, employer.id);
    const { error } = await admin.from("interviews").update({ share_contact }).eq("id", id).eq("application_id", row.application_id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) { next(error); }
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
    const COLUMNS = "id, user_id, education, experience_years, skills, current_location, preferred_location, preferred_locations, expected_salary, profile_score, boost_status, verified, users!inner(id, name)";
    let q = supabaseAdmin().from("candidate_profiles").select(COLUMNS);
    if (location) q = q.ilike("current_location", `%${location}%`);
    if (min_exp !== undefined) q = q.gte("experience_years", min_exp);
    if (skills) q = q.contains("skills", skills.split(","));
    const { data: candidates } = await q.order("profile_score", { ascending: false }).limit(50);
    res.json({ candidates });
  } catch (e) { next(e); }
});

// Pricing v3 — Express Interest from candidate search. Nudges the candidate
// with the job + employer details so they apply quickly. Contact stays masked
// (this does NOT consume a download). Idempotent per (employer, candidate, job).
r.post("/express-interest", async (req, res, next) => {
  try {
    const { candidate_id, job_id } = z.object({
      candidate_id: z.number().int(),
      job_id: z.number().int().optional(),
    }).parse(req.body);
    const emp = await myEmployer(req.user!.id);
    const admin = supabaseAdmin();

    // Attach a specific job: the one given (must belong to this employer) or the
    // employer's most recent active job as a fallback.
    let job: { id: number; job_title: string } | null = null;
    if (job_id != null) {
      const { data } = await admin.from("jobs")
        .select("id, job_title").eq("id", job_id).eq("employer_id", emp.id).maybeSingle();
      job = data as any;
    } else {
      const { data } = await admin.from("jobs")
        .select("id, job_title").eq("employer_id", emp.id).eq("status", "active")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      job = data as any;
    }
    if (!job) throw new HttpError(400, "no_active_job");

    const { error: insErr } = await admin.from("employer_interests").insert({
      employer_id: emp.id, candidate_id, job_id: job.id,
    });
    const already = insErr && (insErr as { code?: string }).code === "23505";
    if (insErr && !already) throw new HttpError(400, insErr.message);

    if (!already) {
      const company = (emp.company_name as string) || "An employer";
      await admin.from("notifications").insert({
        user_id: candidate_id,
        title: "An employer is interested in you!",
        message: `${company} is interested in your profile for "${job.job_title}". Apply to this job quickly to connect!`,
        notification_type: "system",
        meta: { type: "express_interest", job_id: job.id, employer_id: emp.id },
      });
    }
    res.json({ ok: true, notified: !already, job_id: job.id });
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
