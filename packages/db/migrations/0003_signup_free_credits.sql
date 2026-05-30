-- Free trial: 5 credits on first registration for both candidates and employers.

-- Add credits column to candidate_profiles (parallel to employers.credits).
ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS credits INT NOT NULL DEFAULT 0;

-- Candidate ledger (mirrors employer_credit_ledger).
CREATE TABLE IF NOT EXISTS public.candidate_credit_ledger (
  id           BIGSERIAL PRIMARY KEY,
  candidate_id BIGINT NOT NULL REFERENCES public.candidate_profiles(id) ON DELETE CASCADE,
  delta        INT NOT NULL,
  reason       VARCHAR(64) NOT NULL,
  ref_id       BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Backfill: grant 5 free credits + ledger entry to existing profiles that
-- have never received signup_bonus, so the rule applies retroactively to
-- anyone who registered before this migration.
WITH granted AS (
  UPDATE public.employers e
     SET credits = e.credits + 5
   WHERE NOT EXISTS (
     SELECT 1 FROM public.employer_credit_ledger l
      WHERE l.employer_id = e.id AND l.reason = 'signup_bonus'
   )
   RETURNING e.id
)
INSERT INTO public.employer_credit_ledger (employer_id, delta, reason)
SELECT id, 5, 'signup_bonus' FROM granted;

WITH granted AS (
  UPDATE public.candidate_profiles cp
     SET credits = cp.credits + 5
   WHERE NOT EXISTS (
     SELECT 1 FROM public.candidate_credit_ledger l
      WHERE l.candidate_id = cp.id AND l.reason = 'signup_bonus'
   )
   RETURNING cp.id
)
INSERT INTO public.candidate_credit_ledger (candidate_id, delta, reason)
SELECT id, 5, 'signup_bonus' FROM granted;
