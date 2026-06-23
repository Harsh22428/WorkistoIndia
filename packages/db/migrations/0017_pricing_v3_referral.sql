-- ============================================================
-- Pricing v3 — plan-bundle model + employer referral program.
--
-- Supersedes the v2 credit-spend model:
--  * Employer plans are now self-contained bundles (job posts + combined
--    "candidate database downloads" that unlock number + CV together) and they
--    NOW CARRY VALIDITY (duration in days → employers.current_plan_expiry).
--  * On expiry, the employer's jobs are HIDDEN from public listings
--    (jobs.hidden_by_plan) until the plan is renewed.
--  * Concurrency cap: a tier may own N posts but only `active_job_limit` may be
--    live at once (swap anytime by closing one and posting/activating another).
--  * Employer referral program: refer another employer → when the referred
--    employer makes their FIRST PAID purchase the referrer earns referral
--    credits, redeemable for whole plans (no per-action credit spend anymore).
-- ============================================================

-- ---------- plans: concurrent-active-job cap ----------
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS active_job_limit INT;   -- max simultaneously-live jobs; NULL → treated as 1
-- NOTE: from v3, plans.unlock_quota is the COMBINED "candidate database download"
-- counter — one decrement unlocks the candidate's number AND CV together.
-- cv_download_quota is no longer charged (CV is free once unlocked).

-- ---------- employers: plan validity + referral wallet ----------
ALTER TABLE public.employers
  ADD COLUMN IF NOT EXISTS current_plan_expiry   TIMESTAMPTZ,                 -- NULL = no expiry (Free)
  ADD COLUMN IF NOT EXISTS referral_code         VARCHAR(32),                 -- this employer's own share code
  ADD COLUMN IF NOT EXISTS referred_by_employer  BIGINT REFERENCES public.employers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_credits      INT NOT NULL DEFAULT 0,      -- earned-by-referral wallet
  ADD COLUMN IF NOT EXISTS referral_qualified    BOOLEAN NOT NULL DEFAULT FALSE; -- has THIS employer's first paid purchase already credited their referrer?
CREATE UNIQUE INDEX IF NOT EXISTS idx_employers_referral_code ON public.employers(referral_code) WHERE referral_code IS NOT NULL;

-- ---------- jobs: plan-expiry visibility flag ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS hidden_by_plan BOOLEAN NOT NULL DEFAULT FALSE;     -- TRUE = employer plan lapsed, hide from public listings
CREATE INDEX IF NOT EXISTS idx_jobs_hidden_by_plan ON public.jobs(hidden_by_plan) WHERE hidden_by_plan = TRUE;

-- ---------- referral award log (one award per referred employer) ----------
CREATE TABLE IF NOT EXISTS public.employer_referrals (
  id                    BIGSERIAL PRIMARY KEY,
  referrer_employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  referred_employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  credits_awarded       INT NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(referred_employer_id)                 -- a referred employer can only ever award their referrer once
);
CREATE INDEX IF NOT EXISTS idx_employer_referrals_referrer ON public.employer_referrals(referrer_employer_id);
ALTER TABLE public.employer_referrals ENABLE ROW LEVEL SECURITY;  -- service-role only (API uses admin client)

-- ---------- referral-credit redemptions (spend log) ----------
CREATE TABLE IF NOT EXISTS public.referral_redemptions (
  id            BIGSERIAL PRIMARY KEY,
  employer_id   BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  plan_id       BIGINT NOT NULL REFERENCES public.plans(id),
  credits_spent INT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_referral_redemptions_emp ON public.referral_redemptions(employer_id);
ALTER TABLE public.referral_redemptions ENABLE ROW LEVEL SECURITY;  -- service-role only

-- ---------- Express Interest (employer → candidate nudge from search) ----------
-- When an employer expresses interest in a candidate, the candidate is notified
-- with the job + employer details ("apply this job quickly"). One row per
-- (employer, candidate, job) keeps the nudge idempotent / non-spammy.
CREATE TABLE IF NOT EXISTS public.employer_interests (
  id           BIGSERIAL PRIMARY KEY,
  employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  job_id       BIGINT NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employer_id, candidate_id, job_id)
);
CREATE INDEX IF NOT EXISTS idx_employer_interests_candidate ON public.employer_interests(candidate_id);
ALTER TABLE public.employer_interests ENABLE ROW LEVEL SECURITY;  -- service-role only
