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
    let amount = 0, planRow: any = null;
    if (input.plan_id) {
      const { data } = await admin.from("plans").select("*").eq("id", input.plan_id).single();
      if (!data || !data.active) throw new HttpError(404, "plan_not_found");
      planRow = data; amount = Number(data.price);
    } else if (input.meta?.amount) {
      amount = Number(input.meta.amount);
    }
    if (amount <= 0) throw new HttpError(400, "invalid_amount");

    const order = await rzp().orders.create({
      amount: Math.round(amount * 100), currency: "INR", receipt: `pay_${Date.now()}`,
    });

    const { data: pay } = await admin.from("payments").insert({
      user_id: req.user!.id, amount, currency: "INR",
      payment_type: input.payment_type, payment_status: "pending",
      payment_gateway_id: order.id, plan_id: planRow?.id ?? null, meta: input.meta ?? null,
    }).select().single();

    res.json({ order, payment_id: pay!.id, key_id: process.env.RAZORPAY_KEY_ID });
  } catch (e) { next(e); }
});

r.post("/verify", async (req, res, next) => {
  try {
    const input = VerifyPaymentSchema.parse(req.body);
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(`${input.razorpay_order_id}|${input.razorpay_payment_id}`)
      .digest("hex");
    if (expected !== input.razorpay_signature) throw new HttpError(400, "invalid_signature");

    const admin = supabaseAdmin();
    const { data: pay } = await admin.from("payments").update({
      payment_status: "success", payment_gateway_id: input.razorpay_payment_id,
    }).eq("id", input.payment_id).eq("user_id", req.user!.id).select().single();
    if (!pay) throw new HttpError(404, "payment_not_found");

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
