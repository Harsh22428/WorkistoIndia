import { Router, type Request, type Response, type NextFunction } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { HttpError } from "../middleware/error";
import { supabaseAdmin } from "../lib/supabase";
import { sendTemplated, notifyApplicationStatus } from "../services/notifications";

const r = Router();

// HMAC guard so only Postgres triggers (sharing INTERNAL_WEBHOOK_SECRET) can invoke these.
function verifyHmac(req: Request, _res: Response, next: NextFunction) {
  try {
    const secret = process.env.INTERNAL_WEBHOOK_SECRET;
    if (!secret) throw new HttpError(500, "internal_secret_not_configured");
    const provided = req.header("x-internal-signature") ?? "";
    const raw = (req as any).rawBody as Buffer | undefined;
    const body = raw ? raw.toString("utf8") : JSON.stringify(req.body ?? {});
    const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
    if (provided.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
      throw new HttpError(401, "bad_signature");
    }
    next();
  } catch (e) { next(e); }
}

r.use(verifyHmac);

// Fired on INSERT to profile_views: if the candidate has no active boost, send an upsell.
r.post("/boost-upsell", async (req, res, next) => {
  try {
    const { candidate_id, viewer_id } = z.object({
      candidate_id: z.number().int(),
      viewer_id: z.number().int().nullable().optional(),
    }).parse(req.body);
    const admin = supabaseAdmin();
    const { data: activeBoost } = await admin
      .from("profile_boosts")
      .select("id")
      .eq("user_id", candidate_id)
      .eq("status", "active")
      .gte("end_date", new Date().toISOString())
      .maybeSingle();
    if (activeBoost) return res.json({ skipped: "already_boosted" });

    // Rate limit: at most one profile_view-type notification per candidate per 24h.
    const { data: recent } = await admin
      .from("notifications")
      .select("id")
      .eq("user_id", candidate_id)
      .eq("notification_type", "profile_view")
      .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString())
      .limit(1);
    if (recent && recent.length) return res.json({ skipped: "recently_prompted" });

    await sendTemplated(candidate_id, "boost_upsell", { viewer_id: viewer_id ?? null });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Fired on UPDATE to applications.application_status.
r.post("/application-status", async (req, res, next) => {
  try {
    const { application_id, new_status } = z.object({
      application_id: z.number().int(),
      new_status: z.string(),
    }).parse(req.body);
    await notifyApplicationStatus(application_id, new_status);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
