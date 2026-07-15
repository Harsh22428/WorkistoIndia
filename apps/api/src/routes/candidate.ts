import { Router } from "express";
import multer from "multer";
import pdfParse from "pdf-parse";
import { z } from "zod";
import { authJwt, requireRole } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { CandidateProfileSchema } from "@workisto/shared";
import { analyzeResumeText } from "@workisto/shared";
import { recalcProfileScore } from "../services/profileScore";
import { awardReferralPointOnProfileComplete } from "../services/partnerReferral";
import { recommendedJobsForCandidate } from "../services/matching";
import { generateResumePdf } from "../services/resumeGenerator";
import { resolveResumeUrl, resolvePhotoUrl, photosBucket } from "../lib/storage";
import { HttpError } from "../middleware/error";
import { resolveCandidatePlan, requireCandidateFeature, candidateHasFeature } from "../services/entitlements";

const r = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  // Only accept PDFs. The analyzer is PDF-based and this is the first line of
  // defense against arbitrary file uploads; pdf-parse later rejects spoofed
  // content. Rejected files arrive as no file -> handler returns pdf_required.
  fileFilter: (_req, file, cb) => cb(null, file.mimetype === "application/pdf"),
});
const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, IMAGE_MIMES.includes(file.mimetype)),
});

r.use(authJwt, requireRole("candidate"));

r.get("/profile", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data, error } = await admin
      .from("candidate_profiles")
      .select("*, users!inner(id, name, email, mobile, locale)")
      .eq("user_id", req.user!.id)
      .single();
    if (error) throw error;
    res.json({ profile: { ...data, photo_url: await resolvePhotoUrl(data.photo_url) } });
  } catch (e) { next(e); }
});

r.put("/profile", async (req, res, next) => {
  try {
    const { name, onboarding_step, ...input } = CandidateProfileSchema.parse(req.body);
    const admin = supabaseAdmin();

    // preferred_locations (wizard step 6) is the source of truth for matching;
    // the legacy free-text preferred_location is kept as a derived display
    // string so resume templates and employer views stay coherent without
    // their own changes. Done server-side so no client can bypass it. An
    // explicit empty array clears the string → resume shows "Flexible".
    if (input.preferred_locations) {
      (input as Record<string, unknown>).preferred_location =
        input.preferred_locations.map((l) => `${l.city}, ${l.state}`).join("; ").slice(0, 250) || null;
    }

    // name lives on users, not candidate_profiles — the wizard's Personal
    // Details step can update it even though the field was collected once at
    // registration.
    if (name) {
      const { error: nameErr } = await admin.from("users").update({ name }).eq("id", req.user!.id);
      if (nameErr) throw new HttpError(400, nameErr.message);
    }

    // onboarding_step only ever moves forward: a candidate revisiting an
    // earlier completed step to tweak details shouldn't rewind their resume
    // point on the dashboard widget.
    if (onboarding_step != null) {
      const { data: current } = await admin.from("candidate_profiles").select("onboarding_step").eq("user_id", req.user!.id).single();
      (input as Record<string, unknown>).onboarding_step = Math.max(current?.onboarding_step ?? 0, onboarding_step);
    }

    const { error: updateErr } = await admin.from("candidate_profiles").update({ ...input, updated_at: new Date().toISOString() }).eq("user_id", req.user!.id);
    if (updateErr) throw new HttpError(400, updateErr.message);
    const score = await recalcProfileScore(req.user!.id);

    // Referral point: award the referrer once the candidate's profile is
    // COMPLETE (all 5 wizard sections done, or a full-strength score). Swallow
    // errors so a scoring hiccup never breaks the save; the award is idempotent
    // (partial unique index on partner_commissions for verified_profile).
    const { data: cp } = await admin
      .from("candidate_profiles")
      .select("onboarding_step, profile_score")
      .eq("user_id", req.user!.id)
      .single();
    if ((cp?.onboarding_step ?? 0) >= 5 || (cp?.profile_score ?? 0) >= 100) {
      await awardReferralPointOnProfileComplete(admin, req.user!.id).catch(() => {});
    }

    res.json({ ok: true, profile_score: score });
  } catch (e) { next(e); }
});

r.post("/resume-upload", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "pdf_required");
    const admin = supabaseAdmin();
    const bucket = process.env.SUPABASE_STORAGE_BUCKET_RESUMES ?? "resumes";
    const path = `${req.user!.id}/${Date.now()}_${req.file.originalname.replace(/[^\w.\-]/g, "_")}`;
    const { error: upErr } = await admin.storage.from(bucket).upload(path, req.file.buffer, {
      contentType: req.file.mimetype, upsert: true,
    });
    if (upErr) throw new HttpError(400, upErr.message);

    // Parse + analyze
    let text = "";
    try { text = (await pdfParse(req.file.buffer)).text; } catch { /* scan / unreadable */ }
    const analysis = analyzeResumeText(text);

    // Store the storage PATH (private bucket); never a public URL.
    const { data: row, error } = await admin.from("resumes").insert({
      user_id: req.user!.id,
      resume_file: path,
      resume_score: analysis.score,
      analysis,
    }).select().single();
    if (error) throw error;

    await admin.from("candidate_profiles").update({ resume_id: row.id }).eq("user_id", req.user!.id);
    await recalcProfileScore(req.user!.id);

    res.status(201).json({ resume: { ...row, resume_file: await resolveResumeUrl(row.resume_file) } });
  } catch (e) { next(e); }
});

r.get("/resume", async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("resumes").select("*").eq("user_id", req.user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    res.json({ resume: data ? { ...data, resume_file: await resolveResumeUrl(data.resume_file) } : null });
  } catch (e) { next(e); }
});

r.delete("/resume", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    await admin.from("candidate_profiles").update({ resume_id: null }).eq("user_id", req.user!.id);
    await admin.from("resumes").delete().eq("user_id", req.user!.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Profile completion wizard — Step 1 photo upload. Same private-bucket +
// signed-URL pattern as resumes (photo is PII, never a public URL).
r.post("/photo-upload", uploadPhoto.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "image_required");
    const admin = supabaseAdmin();
    const ext = req.file.mimetype === "image/png" ? "png" : req.file.mimetype === "image/webp" ? "webp" : "jpg";
    const path = `${req.user!.id}/${Date.now()}.${ext}`;
    const { error: upErr } = await admin.storage.from(photosBucket()).upload(path, req.file.buffer, {
      contentType: req.file.mimetype, upsert: true,
    });
    if (upErr) throw new HttpError(400, upErr.message);

    const { error: photoErr } = await admin.from("candidate_profiles").update({ photo_url: path, updated_at: new Date().toISOString() }).eq("user_id", req.user!.id);
    if (photoErr) throw new HttpError(400, photoErr.message);
    await recalcProfileScore(req.user!.id);

    res.status(201).json({ photo_url: await resolvePhotoUrl(path) });
  } catch (e) { next(e); }
});

r.get("/recommended-jobs", async (req, res, next) => {
  try {
    const { verified_only } = z.object({ verified_only: z.coerce.boolean().optional() }).parse(req.query);
    // Verified Job Search Filter (Recommended+): restrict matches to verified
    // employers. The filter itself is a paid feature.
    let verifiedOnly = false;
    if (verified_only) {
      await requireCandidateFeature(supabaseAdmin(), req.user!.id, "verified_filter");
      verifiedOnly = true;
    }
    const results = await recommendedJobsForCandidate(req.user!.id, 10, { verifiedOnly });
    res.json({ results });
  } catch (e) { next(e); }
});

r.get("/applications", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from("applications")
      .select("*, jobs(id, job_title, location, employers(company_name))")
      .eq("candidate_id", req.user!.id)
      .order("applied_date", { ascending: false });
    if (error) throw error;
    res.json({ applications: data });
  } catch (e) { next(e); }
});

r.post("/apply-job", async (req, res, next) => {
  try {
    const { job_id } = z.object({ job_id: z.number().int() }).parse(req.body);
    const admin = supabaseAdmin();
    // Prevent dup + require active job
    const { data: job } = await admin.from("jobs").select("id, status, employer_id").eq("id", job_id).single();
    if (!job || job.status !== "active") throw new HttpError(400, "job_not_active");

    // Pricing v2 — enforce the employer plan's PER-JOB application cap. The cap
    // lives entirely on the employer's entitlements; we never read or expose any
    // candidate-side plan state here (the two families stay separate).
    const { data: emp } = await admin.from("employers").select("applications_cap").eq("id", job.employer_id).maybeSingle();
    if (emp?.applications_cap != null) {
      const { count } = await admin
        .from("applications")
        .select("*", { count: "exact", head: true })
        .eq("job_id", job_id);
      if ((count ?? 0) >= emp.applications_cap) throw new HttpError(409, "applications_full");
    }

    // Direct Shortlist Queue (premium): an entitled candidate's application is
    // flagged priority so it surfaces at the top of the employer's applicants.
    const priority = await candidateHasFeature(admin, req.user!.id, "direct_shortlist");

    const { data, error } = await admin.from("applications").insert({
      job_id, candidate_id: req.user!.id, application_status: "applied", priority,
    }).select().single();
    if (error) {
      // UNIQUE(job_id, candidate_id) violation → the candidate already applied.
      // Return a clean, actionable code instead of leaking the raw PG message.
      if ((error as { code?: string }).code === "23505") throw new HttpError(409, "already_applied");
      throw new HttpError(400, error.message);
    }
    res.status(201).json({ application: data });
  } catch (e) { next(e); }
});

r.get("/saved-jobs", async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin()
      .from("saved_jobs")
      .select("job_id, jobs(*, employers(company_name, company_logo))")
      .eq("user_id", req.user!.id);
    res.json({ saved: data });
  } catch (e) { next(e); }
});

r.post("/save-job", async (req, res, next) => {
  try {
    const { job_id } = z.object({ job_id: z.number().int() }).parse(req.body);
    await supabaseAdmin().from("saved_jobs").upsert({ user_id: req.user!.id, job_id });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.delete("/save-job/:job_id", async (req, res, next) => {
  try {
    await supabaseAdmin().from("saved_jobs").delete().eq("user_id", req.user!.id).eq("job_id", req.params.job_id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.get("/profile-views", async (req, res, next) => {
  try {
    const { data, count } = await supabaseAdmin()
      .from("profile_views")
      .select("*", { count: "exact" })
      .eq("candidate_id", req.user!.id)
      .order("created_at", { ascending: false })
      .limit(50);
    res.json({ views: data, total: count });
  } catch (e) { next(e); }
});

// Resume Maker is a paid feature. The template tiers map to plan flags:
//   simple / modern → resume_maker (Basic+)
//   corporate (HR-format CV) → hr_cv (Recommended+)
//   ats (ATS-optimised CV) → ats_cv (Premium)
const TEMPLATE_FLAG: Record<string, string> = { corporate: "hr_cv", ats: "ats_cv" };
r.post("/generate-resume", async (req, res, next) => {
  try {
    const { template } = z.object({ template: z.enum(["corporate", "modern", "simple", "ats"]).default("simple") }).parse(req.body);
    const admin = supabaseAdmin();
    // Base gate: any generation requires Resume Maker.
    await requireCandidateFeature(admin, req.user!.id, "resume_maker");
    // Premium templates require their own flag on top.
    if (TEMPLATE_FLAG[template]) await requireCandidateFeature(admin, req.user!.id, TEMPLATE_FLAG[template]);
    const url = await generateResumePdf(req.user!.id, template);
    res.json({ url });
  } catch (e) { next(e); }
});

// Pricing v2 — current candidate plan, highlight status, credits, and features.
r.get("/entitlements", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data: profile } = await admin
      .from("candidate_profiles")
      .select("current_plan_id, credits, boost_status, boost_expiry")
      .eq("user_id", req.user!.id).single();
    const plan = profile ? await resolveCandidatePlan(admin, profile) : null;
    res.json({
      plan: plan ? { id: plan.id, name: (plan as any).plan_name, tier: plan.tier } : null,
      credits: profile?.credits ?? 0,
      highlighted: !!profile?.boost_status,
      highlight_expiry: profile?.boost_expiry ?? null,
      features: plan?.feature_flags ?? {},
    });
  } catch (e) { next(e); }
});

r.get("/analyze-resume", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data } = await admin.from("resumes").select("*").eq("user_id", req.user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    // The raw score is free for everyone; the actionable improvement tips
    // (suggestions + missing keywords) are gated behind the score_tips feature.
    const hasTips = await candidateHasFeature(admin, req.user!.id, "score_tips");
    let analysis = data?.analysis ?? null;
    if (analysis && !hasTips) {
      const { suggestions, missing_keywords, ...rest } = analysis as Record<string, unknown>;
      analysis = rest;
    }
    res.json({ analysis, score: data?.resume_score ?? 0, tips_locked: !!data?.analysis && !hasTips });
  } catch (e) { next(e); }
});

export default r;
