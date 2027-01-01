import { Router } from "express";
import { createHash } from "node:crypto";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { authJwt, requireAdmin } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { sendTemplated } from "../services/notifications";
import { HttpError } from "../middleware/error";

const r = Router();
const registration = z.object({ registration_id: z.string().uuid(), revoke_secret: z.string().uuid() });
const digest = (secret: string) => createHash("sha256").update(secret).digest("hex");
const revokeLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { error: "too_many_requests" } });

r.get("/", authJwt, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("notifications").select("*").eq("user_id", req.user!.id).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    res.json({ notifications: data });
  } catch (e) { next(e); }
});

const followupFields = "followup_push, followup_quiet, followup_whatsapp";
const followupSettings = z.object({ followup_push: z.boolean(), followup_quiet: z.boolean(), followup_whatsapp: z.boolean() }).partial().strict();
r.get("/followup-settings", authJwt, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("users").select(followupFields).eq("id", req.user!.id).single();
    if (error) throw error;
    res.json(data);
  } catch (error) { next(error); }
});
r.patch("/followup-settings", authJwt, async (req, res, next) => {
  try {
    const input = followupSettings.parse(req.body);
    const { data, error } = await supabaseAdmin().from("users").update(input).eq("id", req.user!.id).select(followupFields).single();
    if (error) throw error;
    res.json(data);
  } catch (error) { next(error); }
});

r.get("/:id", authJwt, async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().safe().parse(req.params.id);
    const { data, error } = await supabaseAdmin().from("notifications").select("*").eq("user_id", req.user!.id).eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "notification_not_found");
    res.set("Cache-Control", "no-store").json({ notification: data });
  } catch (error) { next(error); }
});

r.put("/read", authJwt, async (req, res, next) => {
  try {
    const { ids } = z.object({ ids: z.array(z.number().int().positive()).min(1).optional() }).parse(req.body ?? {});
    let q = supabaseAdmin().from("notifications").update({ status: "read" }).eq("user_id", req.user!.id);
    if (ids?.length) q = q.in("id", ids);
    const { error } = await q;
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/send", authJwt, requireAdmin(), async (req, res, next) => {
  try {
    const { user_id, template_key, data } = z.object({
      user_id: z.number().int(), template_key: z.string(), data: z.record(z.any()).default({}),
    }).parse(req.body);
    await sendTemplated(user_id, template_key, data);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Register (or upsert) a device FCM token for the authenticated user.
r.post("/register-token", authJwt, async (req, res, next) => {
  try {
    const { token, platform, device } = z.object({
      token: z.string().min(10).max(4096),
      platform: z.enum(["web", "android", "ios"]).default("web"),
      device: registration.optional(),
    }).parse(req.body);
    if (platform === "android" && (!device || req.user!.role !== "candidate")) throw new HttpError(400, "invalid_device_registration");
    if (device && platform !== "android") throw new HttpError(400, "invalid_device_registration");
    const admin = supabaseAdmin();
    const revocation = device ? {
      registration_id: device.registration_id, revocation_digest: digest(device.revoke_secret), expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    } : { registration_id: null, revocation_digest: null, expires_at: null };
    const { error } = await admin
      .from("device_tokens")
      .upsert(
        { user_id: req.user!.id, token, platform, last_seen_at: new Date().toISOString(), ...revocation },
        { onConflict: "token" },
      );
    if (error) throw error;
    if (device) {
      const cleanup = await admin.from("device_tokens").delete().eq("registration_id", device.registration_id)
        .eq("revocation_digest", revocation.revocation_digest!).eq("user_id", req.user!.id).neq("token", token);
      if (cleanup.error) throw cleanup.error;
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.delete("/token", authJwt, async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string() }).parse(req.body);
    const { error } = await supabaseAdmin().from("device_tokens").delete().eq("token", token).eq("user_id", req.user!.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// The scoped device credential allows a queued sign-out to be retried after
// the candidate's local auth session has been erased.
r.post("/revoke-device", revokeLimit, async (req, res, next) => {
  try {
    const { registration_id, revoke_secret } = registration.parse(req.body);
    const { error } = await supabaseAdmin().from("device_tokens").delete()
      .eq("registration_id", registration_id).eq("revocation_digest", digest(revoke_secret));
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) { next(error); }
});

export default r;
