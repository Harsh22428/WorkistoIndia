-- 0035 — repair: arc_profiles.business_reg_photo missing on databases that
-- recorded 0029 as applied without it.
--
-- Production had 0029_arc_kyc_pan_aadhaar_photos.sql marked applied in
-- public._migrations, but only three of its four columns existed
-- (aadhar_photo, pan_number, pan_photo present; business_reg_photo absent).
-- Because the runner skips any migration whose filename is already recorded,
-- 0029 could never re-run, so ARC signup failed at PostgREST with
-- "Could not find the 'business_reg_photo' column of 'arc_profiles' in the
-- schema cache". This re-asserts the column under a new filename so every
-- database converges. IF NOT EXISTS keeps it a no-op where 0029 applied fully.

ALTER TABLE public.arc_profiles
  ADD COLUMN IF NOT EXISTS aadhar_photo       TEXT,
  ADD COLUMN IF NOT EXISTS pan_number         VARCHAR(10),
  ADD COLUMN IF NOT EXISTS pan_photo          TEXT,
  ADD COLUMN IF NOT EXISTS business_reg_photo TEXT;

-- PostgREST caches the schema; without this it keeps rejecting the column
-- until the API container restarts.
NOTIFY pgrst, 'reload schema';
