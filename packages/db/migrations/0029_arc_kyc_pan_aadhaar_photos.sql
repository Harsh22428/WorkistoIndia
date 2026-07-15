-- 0029 — ARC KYC: Aadhaar card photo + PAN (number & photo) + business reg. doc
--
-- ARC registration now collects the same identity documents as BD Partner
-- registration (0023): a photo of the Aadhaar card, the PAN number, and a
-- photo of the PAN card — plus an image of the centre's business registration
-- document (CSC certificate / Shops & Estab. licence). The centre photo upload
-- was dropped from the form; the center_photo column stays for rows registered
-- before this change. pan_number is nullable because pre-0029 ARC rows never
-- provided one.

ALTER TABLE public.arc_profiles
  ADD COLUMN IF NOT EXISTS aadhar_photo       TEXT,          -- base64 data-URL for MVP; migrate to Storage URL in prod
  ADD COLUMN IF NOT EXISTS pan_number         VARCHAR(10),   -- 10-char PAN (ABCDE1234F)
  ADD COLUMN IF NOT EXISTS pan_photo          TEXT,          -- base64 data-URL for MVP
  ADD COLUMN IF NOT EXISTS business_reg_photo TEXT;          -- business registration document image (base64 data-URL for MVP)

-- SECURITY: arc_profiles holds Aadhaar + (now) PAN PII. The 0015 RLS lockdown
-- covered it with deny-all, but re-assert here so a fresh database created
-- from migrations alone can't miss it (same pattern as bd_profiles in 0023).
ALTER TABLE public.arc_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS arc_profiles_deny_all ON public.arc_profiles;
CREATE POLICY arc_profiles_deny_all ON public.arc_profiles
  FOR ALL TO authenticated, anon USING (false) WITH CHECK (false);
