-- 0028 — Candidate preferred jobs (free text)
--
-- The wizard's Job Type step now collects up to 10 free-text "preferred job"
-- entries (e.g. "Delivery Driver", "Telecaller") instead of the fixed
-- job_categories picker. The old experience/preferred category id columns
-- stay for legacy rows but are no longer written by the wizard.

ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS preferred_jobs TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_candidate_preferred_jobs ON public.candidate_profiles USING gin(preferred_jobs);
