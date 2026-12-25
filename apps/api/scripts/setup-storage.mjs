// Provisions the Supabase Storage buckets the API writes to. Idempotent — safe
// to re-run; existing buckets are left untouched. Run once per environment
// (the buckets live in the Supabase project, not in code/migrations):
//
//   npm --workspace apps/api run setup:storage
//
// Access goes through the service-role API (which bypasses storage RLS), so no
// per-object storage policies are required for the current upload/read flows.
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in env.");
  process.exit(1);
}

const admin = createClient(url, key);

const RESUMES = process.env.SUPABASE_STORAGE_BUCKET_RESUMES ?? "resumes";
const LOGOS = process.env.SUPABASE_STORAGE_BUCKET_LOGOS ?? "logos";
const PAYMENT_SCREENS = process.env.SUPABASE_STORAGE_BUCKET_PAYMENT_SCREEN ?? "payment-screenshots";
const PHOTOS = process.env.SUPABASE_STORAGE_BUCKET_PHOTOS ?? "candidate-photos";
const MITRA_KYC = process.env.SUPABASE_STORAGE_BUCKET_MITRA_KYC ?? "mitra-kyc";

// resumes: PRIVATE — resumes are PII, read via short-lived signed URLs.
// logos:   PUBLIC  — company branding, served directly.
// payment-screenshots: PRIVATE — payment proof, read via signed URLs only.
const buckets = [
  { id: RESUMES, public: false, fileSizeLimit: 10 * 1024 * 1024, allowedMimeTypes: ["application/pdf"] },
  { id: LOGOS, public: true, fileSizeLimit: 5 * 1024 * 1024, allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"] },
  { id: PAYMENT_SCREENS, public: false, fileSizeLimit: 3 * 1024 * 1024, allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"] },
  { id: PHOTOS, public: false, fileSizeLimit: 3 * 1024 * 1024, allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"] },
  { id: MITRA_KYC, public: false, fileSizeLimit: 3 * 1024 * 1024, allowedMimeTypes: ["image/png", "image/jpeg", "application/pdf"] },
];

const { data: existing, error: listErr } = await admin.storage.listBuckets();
if (listErr) {
  console.error("listBuckets failed:", listErr.message);
  process.exit(1);
}
const have = new Map((existing ?? []).map((b) => [b.name, b]));

let created = 0;
for (const b of buckets) {
  if (have.has(b.id)) {
    if (have.get(b.id).public !== b.public) {
      console.error(`Bucket "${b.id}" has an unexpected access mode. Correct it in Supabase before continuing.`);
      process.exit(1);
    }
    console.log(`✓ bucket "${b.id}" already exists`);
    continue;
  }
  const { error } = await admin.storage.createBucket(b.id, {
    public: b.public,
    fileSizeLimit: b.fileSizeLimit,
    allowedMimeTypes: b.allowedMimeTypes,
  });
  if (error) {
    console.error(`✗ failed to create "${b.id}":`, error.message);
    process.exit(1);
  }
  created++;
  console.log(`+ created bucket "${b.id}" (${b.public ? "public" : "private"})`);
}
console.log(`Storage setup complete. ${created} bucket(s) created.`);
