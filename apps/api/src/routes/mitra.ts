import { Router } from "express";
import { randomUUID } from "node:crypto";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase";
import { authJwt, requireRole } from "../middleware/auth";
import { HttpError } from "../middleware/error";
import { mitraStatus } from "../services/candidateMitra";
import { lookupMitraEnrollment, MITRA_PROOF_TYPES, mitraKycBucket, mitraProofSettings, mitraRateCard, startMitraEnrollment } from "../services/mitraProgram";

const r = Router();
r.use(authJwt, requireRole("candidate"));
r.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
const writeLimit = rateLimit({ windowMs: 10 * 60_000, max: 20, keyGenerator: (req) => String(req.user!.id), standardHeaders: true, legacyHeaders: false, message: { error: "too_many_requests" } });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1 } });

async function assertEnrollmentOpen(candidateId: number) {
  const status = await mitraStatus(candidateId);
  if (!status.available || !mitraProofSettings()) throw new HttpError(503, "mitra_intake_unavailable");
  if (!status.eligible) throw new HttpError(403, "mitra_profile_incomplete");
}

r.get("/enrollment", async (req, res, next) => {
  try {
    const id = req.user!.id;
    const eligibility = await mitraStatus(id);
    if (!eligibility.available) throw new HttpError(503, "mitra_unavailable");
    const admin = supabaseAdmin();
    const [enrollment, account] = await Promise.all([
      lookupMitraEnrollment(id), admin.from("users").select("name,email,mobile,email_verified,mobile_verified").eq("id", id).single(),
    ]);
    if (account.error) throw account.error;
    const documents = enrollment ? await admin.from("mitra_documents").select("kind").eq("enrollment_id", enrollment.id) : null;
    if (documents?.error) throw documents.error;
    res.json({ eligible: eligibility.eligible, score: eligibility.score, intake_available: !!mitraProofSettings(), account: account.data,
      enrollment: enrollment && { ...enrollment, documents: documents?.data.map((entry) => entry.kind) ?? [] }, rate_card: mitraRateCard() });
  } catch (error) { next(error); }
});

r.post("/enrollment", writeLimit, async (req, res, next) => {
  try { await assertEnrollmentOpen(req.user!.id); res.status(201).json(await startMitraEnrollment(req.user!.id)); }
  catch (error) { next(error); }
});

r.post("/documents/:kind", writeLimit, upload.single("file"), async (req, res, next) => {
  try {
    const actor = req.user!.id;
    await assertEnrollmentOpen(actor);
    const { kind } = z.object({ kind: z.enum(MITRA_PROOF_TYPES) }).parse(req.params);
    const enrollment = await lookupMitraEnrollment(actor);
    if (!enrollment || !enrollment.required_proofs.includes(kind) || !["draft", "changes_requested"].includes(enrollment.status)) throw new HttpError(409, "mitra_document_unavailable");
    const file = req.file;
    if (!file) throw new HttpError(400, "mitra_document_required");
    const pdf = file.mimetype === "application/pdf" && file.buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    const jpg = file.mimetype === "image/jpeg" && file.buffer.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
    const png = file.mimetype === "image/png" && file.buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
    if (!pdf && !jpg && !png) throw new HttpError(400, "mitra_invalid_document");
    const path = `${enrollment.id}/${randomUUID()}.${pdf ? "pdf" : jpg ? "jpg" : "png"}`;
    const admin = supabaseAdmin();
    const bucket = admin.storage.from(mitraKycBucket());
    const { error } = await bucket.upload(path, file.buffer, { contentType: file.mimetype });
    if (error) throw error;
    const saved = await admin.rpc("save_mitra_document", { p_enrollment: enrollment.id, p_candidate: actor, p_kind: kind, p_path: path });
    if (saved.error || saved.data?.error) {
      await bucket.remove([path]);
      if (saved.error) throw saved.error;
      throw new HttpError(409, saved.data.error);
    }
    if (saved.data?.previous) {
      const cleaned = await bucket.remove([saved.data.previous]);
      if (cleaned.error) console.warn("mitra_document_cleanup_failed", { enrollmentId: enrollment.id });
    }
    res.status(201).json({ ok: true });
  } catch (error) { next(error); }
});

r.post("/enrollment/submit", writeLimit, async (req, res, next) => {
  try {
    await assertEnrollmentOpen(req.user!.id);
    const enrollment = await lookupMitraEnrollment(req.user!.id);
    if (!enrollment) throw new HttpError(404, "mitra_enrollment_unavailable");
    const { data, error } = await supabaseAdmin().rpc("submit_mitra_enrollment", { p_enrollment: enrollment.id, p_candidate: req.user!.id });
    if (error) throw error;
    if (data !== "submitted" && data !== "verified") throw new HttpError(409, data ?? "mitra_enrollment_unavailable");
    res.json({ status: data });
  } catch (error) { next(error); }
});

r.get("/earnings", async (req, res, next) => {
  try {
    if (!(await mitraStatus(req.user!.id)).available) throw new HttpError(503, "mitra_unavailable");
    const enrollment = await lookupMitraEnrollment(req.user!.id);
    if (enrollment?.status !== "verified") throw new HttpError(403, "mitra_approval_required");
    const { page } = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) }).parse(req.query);
    const admin = supabaseAdmin();
    const start = (page - 1) * 30;
    const [referrals, totals] = await Promise.all([
      admin.from("mitra_referrals").select("id,kind,mitra_awards(status,created_at)").eq("enrollment_id", enrollment.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + 30),
      admin.rpc("mitra_earnings_totals", { p_enrollment: enrollment.id }),
    ]);
    if (referrals.error || totals.error) throw referrals.error ?? totals.error;
    const rows = referrals.data ?? [];
    res.json({ referral_code: `MITRA-${enrollment.id.replaceAll("-", "").slice(0, 24).toUpperCase()}`, totals: totals.data ?? [], has_more: rows.length > 30, rate_card: mitraRateCard(),
      referrals: rows.slice(0, 30).map((row) => ({ id: row.id, kind: row.kind, status: row.mitra_awards.slice().sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.status ?? "pending" })),
    });
  } catch (error) { next(error); }
});

export default r;
