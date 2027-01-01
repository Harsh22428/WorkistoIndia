import { resendClient, resendFrom } from "../lib/resend";
import { photosBucket, resumesBucket } from "../lib/storage";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";
import { mitraKycBucket } from "./mitraProgram";

export async function sendDeletionReceipt(email: string, receipt: string) {
  try {
    const mail = await resendClient();
    if (!mail) return false;
    const { error } = await mail.emails.send({
      from: resendFrom(), to: email, subject: "Jobodaya account deletion request",
      text: `We received your account deletion request. Your account access is suspended while it is processed.\n\nReference: ${receipt}\n\nKeep this reference or use the Jobodaya account deletion page to check its status.`,
    });
    return !error;
  } catch { return false; }
}

export function erasurePolicy() {
  const reference = process.env.CANDIDATE_ERASURE_POLICY_ID?.trim();
  const hiringMode = process.env.CANDIDATE_ERASURE_HIRING_RECORDS?.trim();
  return reference && /^[\w.-]{3,80}$/.test(reference) && (hiringMode === "erase" || hiringMode === "anonymize") ? { reference, hiringMode } : null;
}

async function erasePrivateFiles(bucketId: string, owner: string) {
  const bucket = supabaseAdmin().storage.from(bucketId);
  // Prefixes contain only objects created by the candidate, with no nested paths.
  for (;;) {
    const { data, error } = await bucket.list(owner, { limit: 100 });
    if (error) throw error;
    if (!data.length) return;
    if (data.some((item) => !item.id || !item.name || item.name.includes("/"))) throw new HttpError(409, "erasure_storage_review_required");
    const removed = await bucket.remove(data.map((item) => `${owner}/${item.name}`));
    if (removed.error) throw removed.error;
    if (!removed.data.length) throw new HttpError(409, "erasure_storage_review_required");
  }
}

export async function completeCandidateDeletion(receipt: string, operator: number, evidence: string) {
  const policy = erasurePolicy();
  if (!policy) throw new HttpError(503, "erasure_policy_unavailable");
  const admin = supabaseAdmin();
  const { data: request, error } = await admin.from("candidate_deletion_requests").select("candidate_id,status").eq("receipt", receipt).maybeSingle();
  if (error) throw error;
  if (!request) throw new HttpError(404, "deletion_request_not_found");
  if (request.status === "completed") return;
  if (request.status !== "processing" || !request.candidate_id) throw new HttpError(409, "erasure_not_ready");
  const id = request.candidate_id;
  const [account, enrollment] = await Promise.all([
    admin.from("users").select("auth_id,email").eq("id", id).eq("status", "suspended").eq("role", "candidate").maybeSingle(),
    admin.from("mitra_enrollments").select("id").eq("candidate_id", id).maybeSingle(),
  ]);
  if (account.error || enrollment.error) throw account.error ?? enrollment.error;
  if (!account.data) throw new HttpError(409, "erasure_account_unavailable");

  await Promise.all([
    erasePrivateFiles(resumesBucket(), String(id)), erasePrivateFiles(photosBucket(), String(id)),
    enrollment.data ? erasePrivateFiles(mitraKycBucket(), enrollment.data.id) : Promise.resolve(),
  ]);
  const authId = account.data.auth_id;
  if (authId) {
    const { error: authError } = await admin.auth.admin.deleteUser(authId);
    if (authError && authError.status !== 404) throw authError;
  }
  const done = await admin.rpc("complete_candidate_erasure", {
    p_receipt: receipt, p_candidate: id, p_operator: operator, p_policy: policy.reference, p_evidence: evidence, p_hiring_mode: policy.hiringMode,
  });
  if (done.error) throw done.error;
  if (!done.data?.ok) throw new HttpError(409, done.data?.error ?? "erasure_not_ready");
}
