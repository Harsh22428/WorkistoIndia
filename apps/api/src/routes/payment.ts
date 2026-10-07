import { Router } from "express";
import crypto from "node:crypto";
import multer from "multer";
import { authJwt, requireRole } from "../middleware/auth";
import { CreateOrderSchema, QrSubmitSchema } from "@workisto/shared";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";
import { paymentScreenshotsBucket, resolvePaymentScreenshotUrl } from "../lib/storage";

const r = Router();

// ----- QR / UPI payment helpers -------------------------------------------

const uploadQrScreenshot = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
});

function qrUpiId(): string {
  const id = process.env.QR_UPI_ID?.trim();
  if (!id) throw new HttpError(500, "qr_upi_not_configured");
  return id;
}

function qrPayeeName(): string {
  return process.env.QR_PAYEE_NAME?.trim() || "WorkistoIndia";
}

function qrExpiryMinutes(): number {
  const n = Number(process.env.QR_EXPIRY_MINUTES);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

function qrImageUrl(): string {
  const url = process.env.QR_IMAGE_URL?.trim();
  if (!url) throw new HttpError(500, "qr_image_not_configured");
  return url;
}

function buildUpiUri(upiId: string, amount: number, txnNote: string): string {
  const params = new URLSearchParams({
    pa: upiId,
    pn: qrPayeeName(),
    am: amount.toFixed(2),
    cu: "INR",
    tn: txnNote.slice(0, 80),
  });
  return `upi://pay?${params.toString()}`;
}

async function uploadScreenshot(
  paymentId: number,
  file: Express.Multer.File,
): Promise<string> {
  const ext = file.mimetype === "image/png" ? "png" : file.mimetype === "image/webp" ? "webp" : "jpg";
  const path = `${paymentId}/${Date.now()}.${ext}`;
  const { error } = await supabaseAdmin().storage.from(paymentScreenshotsBucket()).upload(path, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  });
  if (error) throw new HttpError(500, "screenshot_upload_failed", { detail: error.message });
  return path;
}

// All routes below require a logged-in user.
r.use(authJwt);

// Only employers pay — candidates and ARC partners have no paid plans.
r.post("/create-order", requireRole("employer"), async (req, res, next) => {
  try {
    const input = CreateOrderSchema.parse(req.body);
    const admin = supabaseAdmin();
    // SECURITY: price is ALWAYS derived server-side from the plans table. We
    // never trust a client-supplied amount — doing so let users underpay.
    // Every paid benefit requires a plan_id, so plan_id is mandatory here.
    if (!input.plan_id) throw new HttpError(400, "plan_id_required");
    const { data: planRow } = await admin.from("plans").select("*").eq("id", input.plan_id).single();
    if (!planRow || !planRow.active || planRow.plan_type !== "employer") throw new HttpError(404, "plan_not_found");
    const amount = Number(planRow.price);
    if (!(amount > 0)) throw new HttpError(400, "invalid_amount");

    const upiId = qrUpiId();
    const expiryMinutes = qrExpiryMinutes();
    const expiryAt = new Date(Date.now() + expiryMinutes * 60_000);
    const gatewayRef = `qr-${crypto.randomUUID()}`;
    const txnNote = `WI-${input.payment_type}-${planRow.id}`;

    const { data: pay, error: insertError } = await admin.from("payments").insert({
      user_id: req.user!.id,
      amount,
      currency: "INR",
      payment_type: input.payment_type,
      payment_status: "pending",
      payment_gateway_id: gatewayRef,
      gateway: "qr_code",
      plan_id: planRow.id,
      meta: input.meta ?? null,
    }).select().single();
    if (insertError || !pay) {
      throw new HttpError(500, "payment_record_failed", { detail: insertError?.message });
    }

    const { error: qrInsertError } = await admin.from("qr_payment_details").insert({
      payment_id: pay.id,
      upi_id: upiId,
      expiry_at: expiryAt.toISOString(),
    });
    if (qrInsertError) {
      throw new HttpError(500, "qr_record_failed", { detail: qrInsertError.message });
    }

    res.json({
      payment_id: pay.id,
      gateway: "qr_code",
      amount,
      upi_id: upiId,
      qr_image_url: qrImageUrl(),
      upi_uri: buildUpiUri(upiId, amount, txnNote),
      expiry_at: expiryAt.toISOString(),
    });
  } catch (e) { next(e); }
});

// ----- QR / UPI payment submission and status -----------------------------

r.post("/qr/submit", uploadQrScreenshot.single("screenshot"), async (req: any, res, next) => {
  try {
    const input = QrSubmitSchema.parse(req.body);
    const admin = supabaseAdmin();

    const { data: pay } = await admin
      .from("payments")
      .select("*")
      .eq("id", input.payment_id)
      .eq("user_id", req.user!.id)
      .eq("gateway", "qr_code")
      .single();
    if (!pay) throw new HttpError(404, "payment_not_found");

    const { data: qr } = await admin
      .from("qr_payment_details")
      .select("*")
      .eq("payment_id", pay.id)
      .single();
    if (!qr) throw new HttpError(404, "qr_details_not_found");

    if (qr.submitted_at) throw new HttpError(400, "qr_already_submitted");
    if (new Date(qr.expiry_at) <= new Date()) throw new HttpError(400, "qr_expired");

    // Either form of proof is acceptable, but one of them has to be there —
    // otherwise there is nothing for an admin to match against the statement.
    const utr = input.utr?.trim() || null;
    if (!utr && !req.file) throw new HttpError(400, "qr_proof_required");

    let screenshotPath: string | null = null;
    if (req.file) screenshotPath = await uploadScreenshot(pay.id, req.file);

    const { error: updErr } = await admin
      .from("qr_payment_details")
      .update({
        utr_submitted: utr,
        screenshot_path: screenshotPath,
        submitted_at: new Date().toISOString(),
        paid_at: input.paid_at ? new Date(input.paid_at).toISOString() : null,
      })
      .eq("payment_id", pay.id);
    if (updErr) throw new HttpError(500, "qr_submit_failed", { detail: updErr.message });

    res.json({ ok: true });
  } catch (e) {
    console.error("[qr/submit] error:", e);
    next(e);
  }
});

r.get("/qr/:payment_id", async (req, res, next) => {
  try {
    const paymentId = Number(req.params.payment_id);
    if (!Number.isFinite(paymentId)) throw new HttpError(400, "invalid_payment_id");

    const admin = supabaseAdmin();
    const { data: pay } = await admin
      .from("payments")
      .select("id, user_id, payment_status, gateway, amount, plan_id, payment_type, created_at")
      .eq("id", paymentId)
      .eq("user_id", req.user!.id)
      .eq("gateway", "qr_code")
      .single();
    if (!pay) throw new HttpError(404, "payment_not_found");

    const { data: qr } = await admin
      .from("qr_payment_details")
      .select("*")
      .eq("payment_id", pay.id)
      .single();
    if (!qr) throw new HttpError(404, "qr_details_not_found");

    const screenshotUrl = await resolvePaymentScreenshotUrl(qr.screenshot_path, 3600);

    res.json({
      payment: pay,
      qr: {
        ...qr,
        screenshot_url: screenshotUrl,
      },
    });
  } catch (e) { next(e); }
});

r.get("/history", async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("payments").select("*").eq("user_id", req.user!.id).order("created_at", { ascending: false });
    res.json({ payments: data });
  } catch (e) { next(e); }
});

export default r;
