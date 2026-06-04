-- ============================================================
-- Pricing v2 — new candidate & employer plan families.
-- See docs/PRD-pricing-plans.md.
--
-- Key rules baked in here:
--  * Employer plans have NO validity/expiry (duration stays NULL).
--  * Candidate / employer plan state never crosses over.
--  * Quota plans (Basic/Standard/Most Popular) grant counters; credit plans
--    (Smart/Corporate) grant a credit balance.
-- ============================================================

-- ---------- payment_type: add 'plan_subscription' ----------
-- Note: ADD VALUE must NOT sit inside a DO/function block, and the new value
-- can't be USED in this same migration/transaction — the seed (run separately)
-- is what references it. IF NOT EXISTS keeps this idempotent on re-run.
ALTER TYPE payment_type ADD VALUE IF NOT EXISTS 'plan_subscription';

-- ---------- plans: structured entitlement columns ----------
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS tier              VARCHAR(32),
  ADD COLUMN IF NOT EXISTS job_post_quota    INT,        -- NULL = unlimited / credit-based
  ADD COLUMN IF NOT EXISTS application_quota INT,        -- per-job application cap; NULL = unlimited
  ADD COLUMN IF NOT EXISTS unlock_quota      INT,        -- NULL = credit-based
  ADD COLUMN IF NOT EXISTS cv_download_quota INT,        -- NULL = credit-based / none
  ADD COLUMN IF NOT EXISTS highlight_days    INT,        -- candidate highlight duration (15/30/45)
  ADD COLUMN IF NOT EXISTS is_credit_based   BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_contact_sales  BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS list_price        NUMERIC(10,2),   -- strike-through MRP (e.g. 249 shown crossed → free)
  ADD COLUMN IF NOT EXISTS feature_flags     JSONB NOT NULL DEFAULT '{}';

-- ---------- employers: persistent (no-expiry) entitlement counters ----------
ALTER TABLE public.employers
  ADD COLUMN IF NOT EXISTS current_plan_id        BIGINT REFERENCES public.plans(id),
  ADD COLUMN IF NOT EXISTS job_posts_remaining    INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS applications_cap       INT,              -- per-job cap from active plan; NULL = unlimited
  ADD COLUMN IF NOT EXISTS unlocks_remaining      INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cv_downloads_remaining INT NOT NULL DEFAULT 0;
-- employers.credits already exists (used by credit-based tiers).

-- ---------- candidate_profiles: active tier ----------
ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS current_plan_id BIGINT REFERENCES public.plans(id);
-- highlight reuses boost_status / boost_expiry + profile_boosts.

-- ---------- number-unlock tracking ----------
CREATE TABLE IF NOT EXISTS public.contact_unlocks (
  id           BIGSERIAL PRIMARY KEY,
  employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cost_credits INT NOT NULL DEFAULT 0,   -- 0 if covered by quota
  source       VARCHAR(16) NOT NULL,     -- 'quota' | 'credit'
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employer_id, candidate_id)      -- re-unlocking the same candidate is free
);
CREATE INDEX IF NOT EXISTS idx_contact_unlocks_emp ON public.contact_unlocks(employer_id);

-- ---------- CV-download tracking ----------
CREATE TABLE IF NOT EXISTS public.cv_downloads (
  id           BIGSERIAL PRIMARY KEY,
  employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cost_credits INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cv_downloads_emp ON public.cv_downloads(employer_id);

-- ---------- Assisted Hiring leads (Contact Us; employer + candidate ₹999) ----------
CREATE TABLE IF NOT EXISTS public.assisted_hiring_leads (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  side         VARCHAR(16) NOT NULL,                 -- 'employer' | 'candidate'
  name         VARCHAR(255) NOT NULL,
  company      VARCHAR(255),
  mobile       VARCHAR(15) NOT NULL,
  email        VARCHAR(255),
  message      TEXT,
  status       VARCHAR(20) NOT NULL DEFAULT 'new',   -- new | contacted | closed
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assisted_leads_status ON public.assisted_hiring_leads(status);
