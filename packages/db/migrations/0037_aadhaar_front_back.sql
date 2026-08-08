-- ============================================================
-- 0037 — Aadhaar captured as two images (front + back)
--
-- KYC took a single `aadhar_photo`, but an Aadhaar card carries different
-- information on each face: the photo, name, DOB and number on the front, and
-- the address plus QR on the back. One image meant reviewers were either
-- verifying half the card or squinting at two faces crammed into one frame
-- under the 600 KB cap. Both partner types now upload each side separately.
--
-- `aadhar_photo` is KEPT, not dropped: rows created before this change hold a
-- single scan there, and it is the evidence those partners were verified on.
-- Its value is copied into the front slot so reviewers see something in the
-- expected place, and completeness treats a legacy row as satisfied rather
-- than dragging already-approved partners back into the queue
-- (see missingKycFields in apps/api/src/services/partnerKyc.ts).
-- ============================================================

ALTER TABLE public.arc_profiles
  ADD COLUMN IF NOT EXISTS aadhar_front_photo TEXT,
  ADD COLUMN IF NOT EXISTS aadhar_back_photo  TEXT;

ALTER TABLE public.bd_profiles
  ADD COLUMN IF NOT EXISTS aadhar_front_photo TEXT,
  ADD COLUMN IF NOT EXISTS aadhar_back_photo  TEXT;

-- Backfill the front slot from the old single scan. The back stays NULL —
-- we never had it, and inventing one would misrepresent what was verified.
UPDATE public.arc_profiles
   SET aadhar_front_photo = aadhar_photo
 WHERE aadhar_front_photo IS NULL AND aadhar_photo IS NOT NULL;

UPDATE public.bd_profiles
   SET aadhar_front_photo = aadhar_photo
 WHERE aadhar_front_photo IS NULL AND aadhar_photo IS NOT NULL;

NOTIFY pgrst, 'reload schema';
