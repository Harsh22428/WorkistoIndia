-- ============================================================
-- Pricing v3 — CANDIDATE side. The v3 rollout (0017) only covered employers;
-- candidate plans were still v2 (a single boost_status sort key was the only
-- enforced effect of a purchase). This migration adds the columns needed to
-- enforce every advertised candidate-plan feature on the server:
--
--  * candidate_profiles.current_plan_expiry — plan validity (mirrors
--    employers.current_plan_expiry). NULL = no expiry (Free / Assisted).
--  * applications.priority — Direct Shortlist Queue: a premium applicant's
--    application jumps to the top of the employer's applicants list.
--  * candidate_assisted_requests — honest fulfillment queue for the ops-only
--    perks (Priority Interview, Assisted support, Fast interview). The
--    entitlement is real; fulfillment is manual by our team.
-- ============================================================

-- ---------- candidate plan validity ----------
ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS current_plan_expiry TIMESTAMPTZ;   -- NULL = no expiry (Free / Assisted)
CREATE INDEX IF NOT EXISTS idx_candidate_plan_expiry
  ON public.candidate_profiles(current_plan_expiry) WHERE current_plan_expiry IS NOT NULL;

-- ---------- Direct Shortlist Queue ----------
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS priority BOOLEAN NOT NULL DEFAULT FALSE;  -- TRUE = applicant had direct_shortlist at apply time
CREATE INDEX IF NOT EXISTS idx_applications_priority
  ON public.applications(job_id, priority) WHERE priority = TRUE;

-- ---------- Assisted / Priority Interview fulfillment queue ----------
-- One row per perk granted; our team works the queue and flips status.
CREATE TABLE IF NOT EXISTS public.candidate_assisted_requests (
  id            BIGSERIAL PRIMARY KEY,
  candidate_id  BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  plan_id       BIGINT REFERENCES public.plans(id),
  request_type  VARCHAR(32) NOT NULL,            -- priority_interview | assisted_support | fast_interview
  status        VARCHAR(16) NOT NULL DEFAULT 'open',  -- open | in_progress | done
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assisted_requests_candidate ON public.candidate_assisted_requests(candidate_id);
CREATE INDEX IF NOT EXISTS idx_assisted_requests_status ON public.candidate_assisted_requests(status) WHERE status <> 'done';
ALTER TABLE public.candidate_assisted_requests ENABLE ROW LEVEL SECURITY;  -- service-role only (API uses admin client)
