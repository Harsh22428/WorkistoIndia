import { Router } from "express";
import { z } from "zod";
import { authJwt, requireRole } from "../middleware/auth";
import { HttpError } from "../middleware/error";
import { supabaseAdmin } from "../lib/supabase";

const r = Router();
r.use(authJwt, requireRole("candidate", "employer"));

async function profiles(authId: string, kind?: "candidate" | "employer") {
  const { data, error } = await supabaseAdmin().rpc("ensure_person_profiles", { p_auth: authId, p_add: kind ?? null });
  if (error) {
    if (error.message === "verified_mobile_required") throw new HttpError(403, error.message);
    if (error.message === "account_unavailable") throw new HttpError(403, error.message);
    throw error;
  }
  return { profiles: data };
}
r.get("/", async (req, res, next) => {
  try { res.set("Cache-Control", "no-store").json(await profiles(req.user!.auth_id)); }
  catch (error) { next(error); }
});
r.post("/", async (req, res, next) => {
  try {
    const { kind } = z.object({ kind: z.enum(["candidate", "employer"]) }).strict().parse(req.body);
    res.json(await profiles(req.user!.auth_id, kind));
  } catch (error) { next(error); }
});
export default r;
