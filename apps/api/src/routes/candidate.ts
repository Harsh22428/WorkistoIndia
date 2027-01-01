import { Router } from "express";
import { randomUUID } from "node:crypto";
import rateLimit from "express-rate-limit";
import multer from "multer";
import pdfParse from "pdf-parse";
import { z } from "zod";
import { authJwt, requireRole } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { ApplyForJobSchema, CandidateProfileSchema } from "@workisto/shared";
import { analyzeResumeText } from "@workisto/shared";
import { recalcProfileScore } from "../services/profileScore";
import { awardReferralPointOnProfileComplete } from "../services/partnerReferral";
import { recommendedJobsForCandidate } from "../services/matching";
import { generateResumePdf } from "../services/resumeGenerator";
import { resolveResumeUrl, resolvePhotoUrl, photosBucket, resumesBucket } from "../lib/storage";
import { HttpError } from "../middleware/error";
import { sendEmailOtp, verifyEmailOtp } from "../services/emailOtp";
import { sendDeletionReceipt } from "../services/candidateDeletion";
import { consumeMitraHandoff, createMitraHandoff, mitraStatus } from "../services/candidateMitra";

const r = Router();
const reportLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, max: 10, keyGenerator: (req) => String(req.user!.id),
  standardHeaders: true, legacyHeaders: false, message: { error: "too_many_requests" },
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  // Only accept PDFs. The analyzer is PDF-based and this is the first line of
  // defense against arbitrary file uploads; pdf-parse later rejects spoofed
  // content. Rejected files arrive as no file -> handler returns pdf_required.
  fileFilter: (_req, file, cb) => cb(null, file.mimetype === "application/pdf"),
});
const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
function photoExtension(file: Express.Multer.File) {
  const bytes = file.buffer;
  if (file.mimetype === "image/jpeg" && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (file.mimetype === "image/png" && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "png";
  if (file.mimetype === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}
const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, IMAGE_MIMES.includes(file.mimetype)),
});

r.use(authJwt, requireRole("candidate"));
const sensitiveActionLimit = rateLimit({
  windowMs: 10 * 60 * 1000, max: 20, keyGenerator: (req) => String(req.user!.id),
  standardHeaders: true, legacyHeaders: false, message: { error: "too_many_requests" },
});

r.post("/account-deletion/send-code", sensitiveActionLimit, async (req, res, next) => {
  try {
    if (!req.user!.email) throw new HttpError(400, "verified_email_required");
    res.json(await sendEmailOtp(req.user!.email, "deletion"));
  } catch (error) { next(error); }
});

r.post("/account-deletion", sensitiveActionLimit, async (req, res, next) => {
  try {
    const { otp, receipt } = z.object({ otp: z.string().regex(/^\d{6}$/), receipt: z.string().uuid(), confirm: z.literal(true) }).parse(req.body);
    if (!req.user!.email) throw new HttpError(400, "verified_email_required");
    await verifyEmailOtp(req.user!.email, otp, "deletion");
    const { data, error } = await supabaseAdmin().rpc("queue_candidate_deletion", { p_candidate_id: req.user!.id, p_receipt: receipt });
    if (error) throw error;
    if (!data?.receipt) throw new HttpError(403, data?.error ?? "forbidden");
    const [sessionRevocation, receiptMail] = await Promise.allSettled([
      supabaseAdmin().auth.admin.signOut(req.accessToken!, "global"),
      sendDeletionReceipt(req.user!.email, data.receipt),
    ]);
    if (sessionRevocation.status === "rejected" || sessionRevocation.value.error) {
      console.warn("Candidate deletion queued with a session revocation error", { candidateId: req.user!.id });
    }
    res.set("Cache-Control", "no-store").status(202).json({ receipt: data.receipt, status: data.status, receipt_sent: receiptMail.status === "fulfilled" && receiptMail.value });
  } catch (error) { next(error); }
});

r.get("/share-rewards", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const id = req.user!.id;
    const [profile, referrals] = await Promise.all([
      admin.from("candidate_profiles").select("share_key,referral_priority_until,referral_resume_unlocked").eq("user_id", id).single(),
      admin.from("candidate_share_referrals").select("id", { head: true, count: "exact" }).eq("sharer", id).not("qualified_at", "is", null),
    ]);
    if (profile.error) throw profile.error;
    if (referrals.error) throw referrals.error;
    res.json({ code: "C-" + profile.data.share_key.replace(/-/g, "").slice(0, 24).toUpperCase(),
      qualified: referrals.count ?? 0, priority_until: profile.data.referral_priority_until, resume_unlocked: profile.data.referral_resume_unlocked });
  } catch (e) { next(e); }
});

r.get("/mitra/status", async (req, res, next) => {
  try {
    const { available, eligible, minimum_score, score } = await mitraStatus(req.user!.id);
    res.json({ available, eligible, minimum_score, score });
  } catch (error) { next(error); }
});

r.post("/mitra/web-handoff", sensitiveActionLimit, async (req, res, next) => {
  try { res.set("Cache-Control", "no-store").json(await createMitraHandoff(req.user!.id)); }
  catch (error) { next(error); }
});

r.post("/mitra/consume-handoff", sensitiveActionLimit, async (req, res, next) => {
  try {
    const { code } = z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).parse(req.body);
    res.set("Cache-Control", "no-store").json(await consumeMitraHandoff(req.user!.id, code));
  } catch (error) { next(error); }
});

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
    if (!req.file || req.file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") throw new HttpError(400, "pdf_required");
    let text: string;
    try { text = (await pdfParse(req.file.buffer)).text.trim(); }
    catch { throw new HttpError(400, "unreadable_pdf"); }
    const analysis = text ? analyzeResumeText(text) : null;
    const admin = supabaseAdmin();
    const bucket = resumesBucket();
    const path = `${req.user!.id}/${randomUUID()}.pdf`;
    const { error: upErr } = await admin.storage.from(bucket).upload(path, req.file.buffer, {
      contentType: req.file.mimetype, upsert: true,
    });
    if (upErr) throw new HttpError(400, upErr.message);

    // Store the storage PATH (private bucket); never a public URL.
    const { data: row, error } = await admin.from("resumes").insert({
      user_id: req.user!.id,
      resume_file: path,
      resume_score: analysis?.score ?? 0,
      analysis,
    }).select().single();
    if (error) {
      await admin.storage.from(bucket).remove([path]);
      throw error;
    }

    const { error: profileError } = await admin.from("candidate_profiles").update({ resume_id: row.id }).eq("user_id", req.user!.id);
    if (profileError) throw profileError;
    await recalcProfileScore(req.user!.id);

    res.status(201).json({ resume: { ...row, resume_file: await resolveResumeUrl(row.resume_file) } });
  } catch (e) { next(e); }
});

r.get("/resume", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("resumes").select("*").eq("user_id", req.user!.id).eq("source", "upload").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    res.json({ resume: data ? { ...data, resume_file: await resolveResumeUrl(data.resume_file) } : null });
  } catch (e) { next(e); }
});

r.delete("/resume", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const userId = req.user!.id;
    const { data: rows, error } = await admin.from("resumes").select("id, resume_file").eq("user_id", userId).eq("source", "upload");
    if (error) throw error;
    const paths = rows.map((row) => row.resume_file).filter((path) => path.startsWith(`${userId}/`));
    if (paths.length > 0) {
      const { error: storageError } = await admin.storage.from(resumesBucket()).remove(paths);
      if (storageError) throw storageError;
    }
    if (rows.length > 0) {
      // Deleting the referenced resume clears candidate_profiles.resume_id via ON DELETE SET NULL.
      const { error: deleteError } = await admin.from("resumes").delete().eq("user_id", userId).in("id", rows.map((row) => row.id));
      if (deleteError) throw deleteError;
      await recalcProfileScore(userId);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Profile completion wizard — Step 1 photo upload. Same private-bucket +
// signed-URL pattern as resumes (photo is PII, never a public URL).
r.post("/photo-upload", uploadPhoto.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new HttpError(400, "image_required");
    const ext = photoExtension(req.file);
    if (!ext) throw new HttpError(400, "image_required");
    const userId = req.user!.id;
    const admin = supabaseAdmin();
    const previous = await admin.from("candidate_profiles").select("photo_url").eq("user_id", userId).single();
    if (previous.error) throw previous.error;
    const previousPath = previous.data?.photo_url;
    const path = `${userId}/${randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage.from(photosBucket()).upload(path, req.file.buffer, {
      contentType: req.file.mimetype, upsert: true,
    });
    if (upErr) throw new HttpError(400, upErr.message);

    const update = admin.from("candidate_profiles").update({ photo_url: path, updated_at: new Date().toISOString() }).eq("user_id", userId);
    const written = await (previousPath == null ? update.is("photo_url", null) : update.eq("photo_url", previousPath)).select("id").maybeSingle();
    if (written.error || !written.data) {
      await admin.storage.from(photosBucket()).remove([path]);
      if (written.error) throw written.error;
      throw new HttpError(409, "photo_changed");
    }
    if (previousPath?.startsWith(`${userId}/`)) {
      const { error: cleanupError } = await admin.storage.from(photosBucket()).remove([previousPath]);
      if (cleanupError) console.error("candidate_photo_cleanup_failed", { userId, code: cleanupError.name });
    }
    await recalcProfileScore(userId);

    res.status(201).json({ photo_url: await resolvePhotoUrl(path) });
  } catch (e) { next(e); }
});

r.delete("/photo", async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const admin = supabaseAdmin();
    const { data, error } = await admin.from("candidate_profiles").select("photo_url").eq("user_id", userId).single();
    if (error) throw error;
    const path = data?.photo_url;
    if (path) {
      if (path.startsWith(`${userId}/`)) {
        const { error: removalError } = await admin.storage.from(photosBucket()).remove([path]);
        if (removalError) throw removalError;
      }
      const { error: updateError } = await admin.from("candidate_profiles").update({ photo_url: null })
        .eq("user_id", userId).eq("photo_url", path);
      if (updateError) throw updateError;
      await recalcProfileScore(userId);
    }
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.get("/recommended-jobs", async (req, res, next) => {
  try {
    const { verified_only } = z.object({ verified_only: z.coerce.boolean().optional() }).parse(req.query);
    // Verified Job Search Filter: restrict matches to verified employers.
    const results = await recommendedJobsForCandidate(req.user!.id, 10, { verifiedOnly: !!verified_only });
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

r.post("/job-views/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().safe().parse(req.params.id);
    const { error } = await supabaseAdmin().rpc("record_candidate_job_view", { p_job: id, p_candidate: req.user!.id });
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.get("/waiting-application-suggestions", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().rpc("waiting_application_suggestions", { candidate: req.user!.id });
    if (error) throw error;
    res.json({ jobs: data });
  } catch (e) { next(e); }
});

r.get("/interviews", async (req, res, next) => {
  try {
    const { application_id } = z.object({ application_id: z.coerce.number().int().positive().safe().optional() }).parse(req.query);
    let query = supabaseAdmin().from("interviews")
      .select("id, application_id, scheduled_at, mode, location, link, documents_to_bring, instructions, share_contact, attendance, applications!inner(application_status,jobs(job_title,status))")
      .eq("applications.candidate_id", req.user!.id)
      .order("scheduled_at", { ascending: false })
      .order("id", { ascending: false });
    if (application_id) query = query.eq("application_id", application_id);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ interviews: data });
  } catch (error) { next(error); }
});

r.patch("/interviews/:id/attendance", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().safe().parse(req.params.id);
    const { attendance } = z.object({ attendance: z.enum(["coming", "not_coming"]) }).parse(req.body);
    const { data, error } = await supabaseAdmin().rpc("respond_to_interview", {
      p_candidate: req.user!.id, p_interview: id, p_response: attendance,
    });
    if (error) throw error;
    if (!data) throw new HttpError(409, "interview_unavailable");
    res.json({ attendance: data });
  } catch (error) { next(error); }
});

r.get("/interviews/:id/contact", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.coerce.number().int().positive().safe() }).parse(req.params);
    const { data, error } = await supabaseAdmin().from("interviews")
      .select("applications!inner(candidate_id, jobs!inner(employers!inner(users!inner(mobile))))")
      .eq("id", id).eq("share_contact", true).eq("applications.candidate_id", req.user!.id).maybeSingle();
    if (error) throw error;
    const contact = data?.applications as unknown as { jobs?: { employers?: { users?: { mobile?: string } } } } | undefined;
    const phone = contact?.jobs?.employers?.users?.mobile;
    if (!phone) throw new HttpError(404, "contact_unavailable");
    res.set("Cache-Control", "no-store").json({ phone });
  } catch (error) { next(error); }
});

r.post("/apply-job", async (req, res, next) => {
  try {
    const input = ApplyForJobSchema.parse(req.body);
    const { data, error } = await supabaseAdmin().rpc("apply_to_published_job", {
      p_job_id: input.job_id, p_candidate_id: req.user!.id,
      p_screening_version: input.screening_version ?? null, p_answers: input.answers,
    });
    if (error) throw error;
    if (["job_not_active", "screening_required", "screening_invalid"].includes(data?.error)) throw new HttpError(400, data.error);
    if (["already_applied", "applications_full", "screening_changed"].includes(data?.error)) throw new HttpError(409, data.error);
    if (data?.error === "forbidden") throw new HttpError(403, data.error);
    if (!data?.application) throw new Error("apply_to_published_job returned no application");
    res.status(201).json({ application: data.application });
  } catch (e) { next(e); }
});

r.get("/saved-jobs", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from("saved_jobs")
      .select("job_id, jobs(*, employers(company_name, company_logo))")
      .eq("user_id", req.user!.id);
    if (error) throw error;
    res.json({ saved: data });
  } catch (e) { next(e); }
});

r.post("/save-job", async (req, res, next) => {
  try {
    const { job_id } = z.object({ job_id: z.number().int() }).parse(req.body);
    const { error } = await supabaseAdmin().from("saved_jobs").upsert({ user_id: req.user!.id, job_id });
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.delete("/save-job/:job_id", async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin().from("saved_jobs").delete().eq("user_id", req.user!.id).eq("job_id", req.params.job_id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.get("/profile-views", async (req, res, next) => {
  try {
    const { data, count, error } = await supabaseAdmin()
      .from("profile_views")
      .select("created_at", { count: "exact" })
      .eq("candidate_id", req.user!.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50);
    if (error) throw error;
    res.json({ views: data, total: count });
  } catch (e) { next(e); }
});

r.post("/job-reports", reportLimiter, async (req, res, next) => {
  try {
    const { job_id, request_id, reason, details } = z.object({
      job_id: z.number().int().positive().safe(),
      request_id: z.string().uuid(),
      reason: z.enum(["fee_request", "false_listing", "unsafe_contact", "discrimination", "other"]),
      details: z.string().trim().max(500).optional(),
    }).parse(req.body);
    const candidateId = req.user!.id;
    const admin = supabaseAdmin();
    const { data, error } = await admin.from("candidate_job_reports").upsert({
      candidate_id: candidateId, job_id, request_id, reason, details: details || null,
    }, { onConflict: "candidate_id,request_id", ignoreDuplicates: true }).select("id").maybeSingle();
    if (error?.code === "23503") throw new HttpError(404, "job_not_found");
    if (error) throw error;
    if (data) { res.status(201).json({ id: data.id }); return; }
    const { data: existing, error: lookupError } = await admin.from("candidate_job_reports")
      .select("id, job_id, reason, details").eq("candidate_id", candidateId).eq("request_id", request_id).single();
    if (lookupError) throw lookupError;
    if (!existing || existing.job_id !== job_id || existing.reason !== reason || existing.details !== (details || null)) {
      throw new HttpError(409, "report_conflict");
    }
    res.json({ id: existing.id });
  } catch (error) { next(error); }
});

// Resume Maker — every template is free for all candidates.
const resumeGenerationLimit = rateLimit({ windowMs: 60_000, max: 5, keyGenerator: (req) => String(req.user!.id), standardHeaders: true, legacyHeaders: false, message: { error: "too_many_requests" } });
r.post("/generate-resume", resumeGenerationLimit, async (req, res, next) => {
  try {
    const { template, preview } = z.object({ preview: z.boolean().default(false), template: z.enum(["corporate", "modern", "simple", "ats"]).default("simple") }).parse(req.body);
    const result = await generateResumePdf(req.user!.id, template, preview);
    res.set("Cache-Control", "private, no-store").json(result);
  } catch (e) { next(e); }
});

r.get("/analyze-resume", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data, error } = await admin.from("resumes").select("analysis,resume_score").eq("user_id", req.user!.id).eq("source", "upload")
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    res.json({ analysis: data?.analysis ?? null, score: data?.resume_score ?? 0, has_resume: !!data });
  } catch (e) { next(e); }
});

export default r;
