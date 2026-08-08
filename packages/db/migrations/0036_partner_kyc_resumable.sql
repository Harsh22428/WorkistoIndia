-- ============================================================
-- 0036 — Resumable partner KYC
--
-- Registration used to be all-or-nothing: the users row was written first and
-- the arc_profiles / bd_profiles KYC row second, so ANY failure in between
-- (a schema drift, a dropped connection, an oversized upload) left a partner
-- with an account but no KYC row. They could not re-register (email/mobile
-- already taken) and never appeared in the admin review queue — a dead end
-- that needed a manual database fix.
--
-- Partners can now finish KYC after signup at /partner/complete-kyc, which
-- means a profile row may legitimately exist with required fields still blank
-- while the partner works through it. The NOT NULL constraints below made that
-- impossible to represent, so they are relaxed. "Complete" is no longer a
-- storage-level guarantee — it is computed from the required fields (see
-- apps/api/src/services/partnerKyc.ts, the single source of truth used by the
-- partner endpoints AND the admin queues).
-- ============================================================

ALTER TABLE public.arc_profiles
  ALTER COLUMN address       DROP NOT NULL,
  ALTER COLUMN aadhar_number DROP NOT NULL;

ALTER TABLE public.bd_profiles
  ALTER COLUMN area_of_operation DROP NOT NULL,
  ALTER COLUMN aadhar_number     DROP NOT NULL,
  ALTER COLUMN pan_number        DROP NOT NULL;

-- Records when the partner submitted a complete KYC set. NULL = still pending
-- completion. Admins use this to tell "waiting on the partner" apart from
-- "waiting on us to review".
ALTER TABLE public.arc_profiles ADD COLUMN IF NOT EXISTS kyc_submitted_at TIMESTAMPTZ;
ALTER TABLE public.bd_profiles  ADD COLUMN IF NOT EXISTS kyc_submitted_at TIMESTAMPTZ;

-- Backfill: every row that predates resumable KYC was written by the old
-- all-or-nothing signup, so it is complete by construction.
UPDATE public.arc_profiles SET kyc_submitted_at = created_at WHERE kyc_submitted_at IS NULL;
UPDATE public.bd_profiles  SET kyc_submitted_at = created_at WHERE kyc_submitted_at IS NULL;

NOTIFY pgrst, 'reload schema';
