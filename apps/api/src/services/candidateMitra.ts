import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";

const minimumScore = 80;
const digest = (code: string) => createHash("sha256").update(code).digest("hex");

export async function mitraStatus(candidateId: number) {
  const path = process.env.MITRA_WEB_ENROLLMENT_PATH?.trim();
  if (!path || !/^\/mitra\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(path)) {
    return { available: false, eligible: false, minimum_score: minimumScore, score: 0 } as const;
  }
  const { data, error } = await supabaseAdmin().from("candidate_profiles").select("profile_score").eq("user_id", candidateId).maybeSingle();
  if (error) throw error;
  const score = Number(data?.profile_score ?? 0);
  return { available: true, eligible: score >= minimumScore, minimum_score: minimumScore, score, path } as const;
}

export async function createMitraHandoff(candidateId: number) {
  const status = await mitraStatus(candidateId);
  if (!status.available) throw new HttpError(503, "mitra_unavailable");
  if (!status.eligible) throw new HttpError(403, "mitra_profile_incomplete");
  const admin = supabaseAdmin();
  const cleanup = await admin.from("candidate_mitra_handoffs").delete().eq("candidate_id", candidateId).lt("expires_at", new Date().toISOString());
  if (cleanup.error) throw cleanup.error;
  const code = randomBytes(32).toString("base64url");
  const { error } = await admin.from("candidate_mitra_handoffs").insert({
    candidate_id: candidateId, code_digest: digest(code), expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  });
  if (error) throw error;
  return { code };
}

export async function consumeMitraHandoff(candidateId: number, code: string) {
  const status = await mitraStatus(candidateId);
  if (!status.available) throw new HttpError(503, "mitra_unavailable");
  if (!status.eligible) throw new HttpError(403, "mitra_profile_incomplete");
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin().from("candidate_mitra_handoffs").update({ consumed_at: now })
    .eq("code_digest", digest(code)).eq("candidate_id", candidateId).is("consumed_at", null).gt("expires_at", now)
    .select("candidate_id").maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(409, "mitra_handoff_unavailable");
  return { path: status.path };
}
