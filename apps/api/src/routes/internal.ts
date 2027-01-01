import { Router, type Request, type Response, type NextFunction } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { HttpError } from "../middleware/error";
import { notifyApplicationStatus } from "../services/notifications";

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

// Fired on UPDATE to applications.application_status.
r.post("/application-status", async (req, res, next) => {
  try {
    const { application_id, new_status, event_at } = z.object({
      application_id: z.number().int(),
      new_status: z.string(),
      event_at: z.string().datetime({ offset: true }).optional(),
    }).parse(req.body);
    await notifyApplicationStatus(application_id, new_status, {}, event_at);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
