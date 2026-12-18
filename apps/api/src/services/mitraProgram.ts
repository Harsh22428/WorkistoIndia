import { createHmac, randomUUID } from "node:crypto";
import { normalizeIndianMobile } from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { supabaseAdmin } from "../lib/supabase";

export const MITRA_PROOF_TYPES = ["identity", "address", "student"] as const;
type Proof = typeof MITRA_PROOF_TYPES[number];
export const mitraKycBucket = () => process.env.SUPABASE_STORAGE_BUCKET_MITRA_KYC ?? "mitra-kyc";

export function mitraProofSettings() {
  const types = [...new Set((process.env.MITRA_REQUIRED_PROOFS ?? "").split(",").map((type) => type.trim()).filter(Boolean))];
  const secret = process.env.MITRA_IDENTITY_KEY?.trim();
  if (!secret || secret.length < 32 || !types.length || types.some((type) => !MITRA_PROOF_TYPES.includes(type as Proof))) return null;
  return { proofs: types as Proof[], secret };
}

export function mitraRateCard() {
  const version = process.env.MITRA_RATE_CARD_VERSION?.trim();
  const effective_date = process.env.MITRA_RATE_CARD_DATE?.trim();
  const minimum_paise = Number(process.env.MITRA_MIN_PAYOUT_PAISE);
  if (!version || !effective_date || !/^\d{4}-\d{2}-\d{2}$/.test(effective_date) || !Number.isFinite(Date.parse(effective_date))
    || !Number.isSafeInteger(minimum_paise) || minimum_paise <= 0) return null;
  return { version, effective_date, minimum_paise };
}

export async function lookupMitraEnrollment(candidateId: number) {
  const { data, error } = await supabaseAdmin().from("mitra_enrollments").select("id,status,required_proofs").eq("candidate_id", candidateId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function startMitraEnrollment(candidateId: number) {
  const existing = await lookupMitraEnrollment(candidateId);
  if (existing) return existing;
  const settings = mitraProofSettings();
  if (!settings) throw new HttpError(503, "mitra_intake_unavailable");
  const client = supabaseAdmin();
  const { data: account, error } = await client.from("users").select("email,mobile,email_verified,mobile_verified").eq("id", candidateId).single();
  if (error) throw error;
  const phone = normalizeIndianMobile(account.mobile ?? "");
  const email = account.email?.trim().toLowerCase();
  if (!email || !phone || !account.email_verified || !account.mobile_verified) throw new HttpError(409, "verified_mitra_contacts_required");
  const digest = (value: string) => createHmac("sha256", settings.secret).update(value).digest("hex");
  const result = await client.from("mitra_enrollments").insert({ id: randomUUID(), candidate_id: candidateId,
    required_proofs: settings.proofs, email_key: digest(`email:${email}`), mobile_key: digest(`mobile:${phone}`),
  }).select("id,status,required_proofs").single();
  if (result.error?.code === "23505") {
    const retry = await lookupMitraEnrollment(candidateId);
    if (retry) return retry;
    throw new HttpError(409, "mitra_identity_unavailable");
  }
  if (result.error) throw result.error;
  return result.data;
}

export async function recordMitraAttribution(code: string | null | undefined, userId: number, role: string) {
  if (role !== "candidate" && role !== "employer" || !code?.startsWith("MITRA-")) return;
  const key = code.slice(6).toLowerCase();
  if (!/^[a-f\d]{24}$/.test(key)) return;
  const admin = supabaseAdmin();
  const { data, error } = await admin.from("mitra_enrollments").select("id,candidate_id").eq("referral_key", key).eq("status", "verified").maybeSingle();
  if (error) throw error;
  if (!data?.candidate_id || data.candidate_id === userId) return;
  const linked = await admin.from("mitra_referrals").upsert({ id: randomUUID(), enrollment_id: data.id, referred_user_id: userId, kind: role }, { onConflict: "referred_user_id", ignoreDuplicates: true });
  if (linked.error) throw linked.error;
}
