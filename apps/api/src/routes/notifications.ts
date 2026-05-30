import { Router } from "express";
import { z } from "zod";
import { authJwt, requireAdmin } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { sendTemplated } from "../services/notifications";

const r = Router();

r.get("/", authJwt, async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("notifications").select("*").eq("user_id", req.user!.id).order("created_at", { ascending: false }).limit(100);
    res.json({ notifications: data });
  } catch (e) { next(e); }
});

r.put("/read", authJwt, async (req, res, next) => {
  try {
    const { ids } = z.object({ ids: z.array(z.number()).optional() }).parse(req.body ?? {});
    let q = supabaseAdmin().from("notifications").update({ status: "read" }).eq("user_id", req.user!.id);
    if (ids?.length) q = q.in("id", ids);
    await q;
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
    const { token, platform } = z.object({
      token: z.string().min(10),
      platform: z.enum(["web", "android", "ios"]).default("web"),
    }).parse(req.body);
    const admin = supabaseAdmin();
    await admin
      .from("device_tokens")
      .upsert(
        { user_id: req.user!.id, token, platform, last_seen_at: new Date().toISOString() },
        { onConflict: "token" },
      );
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.delete("/token", authJwt, async (req, res, next) => {
  try {
    const { token } = z.object({ token: z.string() }).parse(req.body);
    await supabaseAdmin().from("device_tokens").delete().eq("token", token).eq("user_id", req.user!.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
