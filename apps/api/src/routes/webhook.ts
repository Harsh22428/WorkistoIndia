import { Router } from "express";
import crypto from "node:crypto";
import { handleIncoming } from "../services/whatsappBot";

const r = Router();

// WATI (or Twilio) posts incoming WhatsApp messages here.
// Set WATI_WEBHOOK_SECRET in your WATI dashboard → Webhook → Token and in your
// .env. FAIL CLOSED: if no secret is configured the endpoint is disabled, and
// the token is compared in constant time — never accept unauthenticated posts.
r.post("/whatsapp", async (req, res) => {
  const secret = process.env.WATI_WEBHOOK_SECRET;
  if (!secret) {
    res.status(503).json({ error: "webhook_not_configured" });
    return;
  }
  const provided = (req.headers["x-wati-token"] ?? req.headers["x-webhook-token"] ?? "") as string;
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }

  // Acknowledge immediately — WATI retries if it doesn't get 200 within a few seconds.
  res.json({ ok: true });

  try {
    const body = req.body ?? {};
    // Normalise across WATI / Twilio / Meta payload shapes
    const phone: string = body.waId ?? body.WaId ?? body.From?.replace("whatsapp:", "") ?? body.phone ?? "";
    const type: string = body.type ?? body.MessageType ?? "text";
    const text: string = body.text?.body ?? body.Body ?? body.body ?? body.message ?? "";

    if (!phone || type !== "text" || !text.trim()) return; // silently drop non-text

    await handleIncoming(phone, text);
  } catch (e) {
    console.error("[webhook/whatsapp]", e);
  }
});

export default r;
