import { Router } from "express";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { authJwt } from "../middleware/auth";
import { CreateOrderSchema, VerifyPaymentSchema } from "@workisto/shared";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";
import { activateAfterPayment } from "../services/paymentActivation";

const r = Router();

function rzp() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });
}

// ----- Razorpay server-to-server webhook ---------------------------------
//
// MUST be mounted BEFORE the auth middleware below — Razorpay calls us
// without a user JWT. Auth here is the X-Razorpay-Signature HMAC header
// validated against RAZORPAY_WEBHOOK_SECRET.
//
// Configure this URL in the Razorpay dashboard → Settings → Webhooks, with
// at minimum the events: payment.captured, payment.failed.
r.post("/webhook", async (req: any, res, next) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new HttpError(500, "webhook_secret_not_configured");

    const signature = req.headers["x-razorpay-signature"] as string | undefined;
    if (!signature) throw new HttpError(400, "missing_signature");

    const raw: Buffer | undefined = req.rawBody;
    if (!raw) throw new HttpError(500, "raw_body_unavailable");

    const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(signature, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new HttpError(400, "invalid_signature");
    }

    const event = req.body?.event as string | undefined;
    const rzpPayment = req.body?.payload?.payment?.entity;
    if (!event || !rzpPayment) {
      // Acknowledge unknown shapes so Razorpay doesn't retry forever.
      return res.json({ ok: true, ignored: true });
    }

    if (event === "payment.captured") {
      const admin = supabaseAdmin();
      const { data: pay } = await admin
        .from("payments")
        .select("*")
        .eq("payment_gateway_id", rzpPayment.order_id)
        .maybeSingle();
      if (!pay) {
        // Order isn't in our DB — ack so Razorpay doesn't retry.
        return res.json({ ok: true, payment_not_found: true });
      }
      if (pay.payment_status !== "success") {
        await admin
          .from("payments")
          .update({ payment_status: "success", payment_gateway_id: rzpPayment.id })
          .eq("id", pay.id);
        pay.payment_status = "success";
        pay.payment_gateway_id = rzpPayment.id;
      }
      const result = await activateAfterPayment(pay);
      return res.json({ ok: true, activation: result.status });
    }

    if (event === "payment.failed") {
      const admin = supabaseAdmin();
      await admin
        .from("payments")
        .update({ payment_status: "failed" })
        .eq("payment_gateway_id", rzpPayment.order_id);
      return res.json({ ok: true });
    }

    return res.json({ ok: true, ignored: true });
  } catch (e) { next(e); }
});

// All routes below require a logged-in user.
r.use(authJwt);

r.post("/create-order", async (req, res, next) => {
  try {
    const input = CreateOrderSchema.parse(req.body);
    const admin = supabaseAdmin();
    // SECURITY: price is ALWAYS derived server-side from the plans table. We
    // never trust a client-supplied amount — doing so let users underpay.
    // Every paid benefit requires a plan_id (see services/paymentActivation),
    // so plan_id is mandatory here.
    if (!input.plan_id) throw new HttpError(400, "plan_id_required");
    const { data: planRow } = await admin.from("plans").select("*").eq("id", input.plan_id).single();
    if (!planRow || !planRow.active) throw new HttpError(404, "plan_not_found");
    const amount = Number(planRow.price);
    if (!(amount > 0)) throw new HttpError(400, "invalid_amount");

    // Razorpay requires a minimum of 100 paise.
    const amountPaise = Math.round(amount * 100);
    if (amountPaise < 100) throw new HttpError(400, "amount_below_minimum");

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      throw new HttpError(500, "razorpay_not_configured");
    }

    // Surface Razorpay-side failures with a clear cause instead of an opaque
    // "internal_error". The most common one is auth failure when the server is
    // running with stale/placeholder keys (restart needed after an .env change).
    let order: any;
    try {
      order = await rzp().orders.create({
        amount: amountPaise, currency: "INR", receipt: `pay_${Date.now()}`,
      });
    } catch (e: any) {
      const desc = e?.error?.description ?? e?.message ?? "razorpay_order_failed";
      // Auth failures usually mean stale/placeholder keys on a server that
      // wasn't restarted after an .env change. Everything else is a 502 (the
      // upstream gateway, not us, failed).
      if (desc === "Authentication failed") {
        throw new HttpError(401, "razorpay_auth_failed", { detail: desc });
      }
      throw new HttpError(502, "razorpay_order_failed", { detail: desc });
    }

    const { data: pay, error: insertError } = await admin.from("payments").insert({
      user_id: req.user!.id, amount, currency: "INR",
      payment_type: input.payment_type, payment_status: "pending",
      payment_gateway_id: order.id, plan_id: planRow?.id ?? null, meta: input.meta ?? null,
    }).select().single();
    if (insertError || !pay) {
      throw new HttpError(500, "payment_record_failed", { detail: insertError?.message });
    }

    res.json({ order, payment_id: pay.id, key_id: process.env.RAZORPAY_KEY_ID });
  } catch (e) { next(e); }
});

r.post("/verify", async (req, res, next) => {
  try {
    const input = VerifyPaymentSchema.parse(req.body);
    const admin = supabaseAdmin();

    // Load the payment row we created at /create-order. The order id we stored
    // (payment_gateway_id) is server-trusted; the client cannot influence it.
    const { data: pay } = await admin
      .from("payments")
      .select("*")
      .eq("id", input.payment_id)
      .eq("user_id", req.user!.id)
      .single();
    if (!pay) throw new HttpError(404, "payment_not_found");

    // SECURITY: bind the verification to THIS payment's order. Without this, a
    // valid signature from any cheap order the attacker owns could be replayed
    // to mark an expensive payment as paid (full payment bypass).
    if (pay.payment_gateway_id !== input.razorpay_order_id) {
      throw new HttpError(400, "order_mismatch");
    }

    // HMAC over the SERVER-stored order id + the claimed payment id, compared
    // in constant time (matches the webhook handler).
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(`${pay.payment_gateway_id}|${input.razorpay_payment_id}`)
      .digest("hex");
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(input.razorpay_signature, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new HttpError(400, "invalid_signature");
    }

    // Idempotent: only flip pending → success once.
    if (pay.payment_status !== "success") {
      await admin
        .from("payments")
        .update({ payment_status: "success", payment_gateway_id: input.razorpay_payment_id })
        .eq("id", pay.id);
      pay.payment_status = "success";
      pay.payment_gateway_id = input.razorpay_payment_id;
    }

    const result = await activateAfterPayment(pay);
    // Surface activation failures to the client so the UI can show a clear
    // message. The payment row is already 'success' and the failure is logged
    // in payment_activations for an admin to retry — money is not lost.
    res.json({ ok: result.status !== "failed", payment: pay, activation: result });
  } catch (e) { next(e); }
});

r.get("/history", async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("payments").select("*").eq("user_id", req.user!.id).order("created_at", { ascending: false });
    res.json({ payments: data });
  } catch (e) { next(e); }
});

export default r;
