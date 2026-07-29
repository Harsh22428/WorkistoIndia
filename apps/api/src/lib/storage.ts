import { supabaseAdmin } from "./supabase";

export function resumesBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_RESUMES ?? "resumes";
}

export function photosBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_PHOTOS ?? "candidate-photos";
}

/**
 * Resolve a stored resume reference into a viewable URL.
 *
 * Resumes are PII (phone, email, address) and must live in a PRIVATE bucket.
 * We store the storage *path* (not a public URL) and mint a short-lived signed
 * URL on read. Legacy rows that stored a full http(s) public URL are passed
 * through unchanged so old data keeps working.
 */
export async function resolveResumeUrl(path: string | null | undefined, expiresSec = 600): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path; // legacy public URL
  const { data } = await supabaseAdmin().storage.from(resumesBucket()).createSignedUrl(path, expiresSec);
  return data?.signedUrl ?? null;
}

// Same private-bucket + signed-URL pattern as resumes — a candidate's photo
// is PII, so we never store a public URL.
export async function resolvePhotoUrl(path: string | null | undefined, expiresSec = 3600): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path; // legacy public URL
  const { data } = await supabaseAdmin().storage.from(photosBucket()).createSignedUrl(path, expiresSec);
  return data?.signedUrl ?? null;
}

// Company logos are branding, not PII, and are rendered on public job listings
// and search results — so they live in a PUBLIC bucket and we store the public
// URL directly. (A signed URL would expire and break those pages.)
export function companyLogosBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_LOGOS ?? "logos";
}

export function companyLogoPublicUrl(path: string): string {
  return supabaseAdmin().storage.from(companyLogosBucket()).getPublicUrl(path).data.publicUrl;
}

export function paymentScreenshotsBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_PAYMENT_SCREEN ?? "payment-screenshots";
}

/**
 * Resolve a stored payment-screenshot path into a short-lived signed URL.
 * Screenshots may contain sensitive transaction details, so they live in a
 * private bucket and are only exposed to the owning user or admins.
 */
export async function resolvePaymentScreenshotUrl(
  path: string | null | undefined,
  expiresSec = 3600,
): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const { data } = await supabaseAdmin().storage.from(paymentScreenshotsBucket()).createSignedUrl(path, expiresSec);
  return data?.signedUrl ?? null;
}
