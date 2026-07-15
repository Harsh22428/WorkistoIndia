-- ============================================================
-- WorkistoIndia — Initial Schema
-- All tables from Spec Section 4 plus operational extras.
-- Works on Supabase Postgres (uses auth.users for Supabase Auth).
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- ENUMS ----------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('candidate','employer','admin','registration_partner','bd_partner');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE user_status AS ENUM ('active','suspended','pending');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE job_type AS ENUM ('full_time','part_time','contract','internship');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE job_status AS ENUM ('active','closed','expired','pending_approval');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE application_status AS ENUM ('applied','viewed','shortlisted','rejected','hired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('pending','verified','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_type AS ENUM (
    'profile_boost','resume_service','employer_credits','featured_job',
    'resume_generator','resume_analyzer','interview_prep','career_boost_pack'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending','success','failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE plan_type AS ENUM ('candidate','employer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_type AS ENUM ('job_alert','application_update','profile_view','interview','system');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE notification_status AS ENUM ('unread','read');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE boost_level AS ENUM ('basic','premium');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE feature_type AS ENUM ('homepage','top_search','urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE commission_event AS ENUM ('candidate_registration','verified_profile','placement','employer_package','referral');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE commission_status AS ENUM ('pending','paid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE admin_role AS ENUM ('super_admin','moderator','support');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- USERS ----------
-- Mirrors auth.users when Supabase Auth is used; we key by auth_id.
CREATE TABLE IF NOT EXISTS public.users (
  id            BIGSERIAL PRIMARY KEY,
  auth_id       UUID UNIQUE,                 -- FK to auth.users.id
  name          VARCHAR(255),
  email         VARCHAR(255) UNIQUE,
  mobile        VARCHAR(15) UNIQUE,
  password      VARCHAR(255),                -- unused if Supabase Auth
  role          user_role NOT NULL DEFAULT 'candidate',
  status        user_status NOT NULL DEFAULT 'active',
  admin_role    admin_role,                  -- only when role='admin'
  referred_by   BIGINT REFERENCES public.users(id),
  last_login_at TIMESTAMPTZ,
  locale        VARCHAR(5) DEFAULT 'en',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users(status);

-- ---------- CANDIDATE PROFILES ----------
CREATE TABLE IF NOT EXISTS public.candidate_profiles (
  id                 BIGSERIAL PRIMARY KEY,
  user_id            BIGINT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  education          TEXT,
  experience_years   INT DEFAULT 0,
  skills             TEXT[] DEFAULT '{}',
  current_location   VARCHAR(255),
  preferred_location VARCHAR(255),
  expected_salary    INT,
  profile_score      INT DEFAULT 0,
  resume_id          BIGINT,
  boost_status       BOOLEAN DEFAULT FALSE,
  boost_expiry       TIMESTAMPTZ,
  verified           BOOLEAN DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_candidate_skills ON public.candidate_profiles USING gin(skills);
CREATE INDEX IF NOT EXISTS idx_candidate_location ON public.candidate_profiles(current_location);
CREATE INDEX IF NOT EXISTS idx_candidate_boost ON public.candidate_profiles(boost_status, profile_score DESC);

-- ---------- EMPLOYERS ----------
CREATE TABLE IF NOT EXISTS public.employers (
  id                  BIGSERIAL PRIMARY KEY,
  user_id             BIGINT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  company_name        VARCHAR(255) NOT NULL,
  company_description TEXT,
  industry            VARCHAR(255),
  company_logo        VARCHAR(500),
  website             VARCHAR(500),
  location            VARCHAR(255),
  verification_status verification_status NOT NULL DEFAULT 'pending',
  credits             INT NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employers_verify ON public.employers(verification_status);

-- ---------- JOBS ----------
CREATE TABLE IF NOT EXISTS public.jobs (
  id                  BIGSERIAL PRIMARY KEY,
  employer_id         BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  job_title           VARCHAR(255) NOT NULL,
  job_description     TEXT NOT NULL,
  salary_min          INT NOT NULL,
  salary_max          INT NOT NULL,
  experience_required INT NOT NULL DEFAULT 0,
  skills_required     TEXT[] NOT NULL DEFAULT '{}',
  location            VARCHAR(255) NOT NULL,
  job_type            job_type NOT NULL,
  featured_status     BOOLEAN NOT NULL DEFAULT FALSE,
  status              job_status NOT NULL DEFAULT 'pending_approval',
  approved_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_skills ON public.jobs USING gin(skills_required);
CREATE INDEX IF NOT EXISTS idx_jobs_location ON public.jobs(location);
CREATE INDEX IF NOT EXISTS idx_jobs_featured ON public.jobs(featured_status) WHERE featured_status = TRUE;

-- ---------- APPLICATIONS ----------
CREATE TABLE IF NOT EXISTS public.applications (
  id                 BIGSERIAL PRIMARY KEY,
  job_id             BIGINT NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  candidate_id       BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  application_status application_status NOT NULL DEFAULT 'applied',
  applied_date       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(job_id, candidate_id)
);
CREATE INDEX IF NOT EXISTS idx_applications_candidate ON public.applications(candidate_id);
CREATE INDEX IF NOT EXISTS idx_applications_job ON public.applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON public.applications(application_status);

-- ---------- RESUMES ----------
CREATE TABLE IF NOT EXISTS public.resumes (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  resume_file  VARCHAR(500) NOT NULL,
  resume_score INT DEFAULT 0,
  analysis     JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_resumes_user ON public.resumes(user_id);

ALTER TABLE public.candidate_profiles
  DROP CONSTRAINT IF EXISTS fk_candidate_resume;
ALTER TABLE public.candidate_profiles
  ADD CONSTRAINT fk_candidate_resume FOREIGN KEY (resume_id)
  REFERENCES public.resumes(id) ON DELETE SET NULL;

-- ---------- SAVED JOBS ----------
CREATE TABLE IF NOT EXISTS public.saved_jobs (
  user_id    BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  job_id     BIGINT NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, job_id)
);

-- ---------- PROFILE VIEWS (for booster upsell trigger) ----------
CREATE TABLE IF NOT EXISTS public.profile_views (
  id           BIGSERIAL PRIMARY KEY,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  viewer_id    BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_profile_views_candidate_day
  ON public.profile_views(candidate_id, created_at);

-- ---------- INTERVIEWS ----------
CREATE TABLE IF NOT EXISTS public.interviews (
  id             BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  candidate_id   BIGINT NOT NULL REFERENCES public.users(id),
  scheduled_at   TIMESTAMPTZ NOT NULL,
  mode           VARCHAR(20) NOT NULL CHECK (mode IN ('online','offline','phone')),
  location       VARCHAR(500),
  link           VARCHAR(500),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- PAYMENTS ----------
CREATE TABLE IF NOT EXISTS public.payments (
  id                 BIGSERIAL PRIMARY KEY,
  user_id            BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount             NUMERIC(10,2) NOT NULL,
  currency           VARCHAR(3) NOT NULL DEFAULT 'INR',
  payment_type       payment_type NOT NULL,
  payment_status     payment_status NOT NULL DEFAULT 'pending',
  payment_gateway_id VARCHAR(255),
  plan_id            BIGINT,
  meta               JSONB,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(payment_status);

-- ---------- PLANS ----------
CREATE TABLE IF NOT EXISTS public.plans (
  id         BIGSERIAL PRIMARY KEY,
  plan_key   VARCHAR(64) UNIQUE NOT NULL,
  plan_name  VARCHAR(255) NOT NULL,
  price      NUMERIC(10,2) NOT NULL,
  duration   INT,                          -- in days
  credits    INT,                          -- for employer packages
  features   TEXT[] DEFAULT '{}',
  plan_type  plan_type NOT NULL,
  payment_type payment_type,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- NOTIFICATIONS ----------
CREATE TABLE IF NOT EXISTS public.notifications (
  id                BIGSERIAL PRIMARY KEY,
  user_id           BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title             VARCHAR(255),
  message           TEXT NOT NULL,
  notification_type notification_type NOT NULL DEFAULT 'system',
  status            notification_status NOT NULL DEFAULT 'unread',
  meta              JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, status);

CREATE TABLE IF NOT EXISTS public.notification_templates (
  id       BIGSERIAL PRIMARY KEY,
  key      VARCHAR(64) UNIQUE NOT NULL,
  title_en VARCHAR(255),
  body_en  TEXT,
  title_hi VARCHAR(255),
  body_hi  TEXT,
  channels TEXT[] NOT NULL DEFAULT '{email,whatsapp,push}',
  type     notification_type NOT NULL DEFAULT 'system'
);

-- ---------- PROFILE BOOSTS ----------
CREATE TABLE IF NOT EXISTS public.profile_boosts (
  id           BIGSERIAL PRIMARY KEY,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  boost_start  TIMESTAMPTZ NOT NULL,
  boost_end    TIMESTAMPTZ NOT NULL,
  boost_level  boost_level NOT NULL DEFAULT 'basic',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_boosts_candidate ON public.profile_boosts(candidate_id);

-- ---------- JOB FEATURES ----------
CREATE TABLE IF NOT EXISTS public.job_features (
  id             BIGSERIAL PRIMARY KEY,
  job_id         BIGINT NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  feature_start  TIMESTAMPTZ NOT NULL,
  feature_end    TIMESTAMPTZ NOT NULL,
  feature_type   feature_type NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- PARTNER COMMISSIONS ----------
CREATE TABLE IF NOT EXISTS public.partner_commissions (
  id           BIGSERIAL PRIMARY KEY,
  partner_id   BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type   commission_event NOT NULL,
  reference_id BIGINT,
  amount       NUMERIC(10,2) NOT NULL,
  status       commission_status NOT NULL DEFAULT 'pending',
  meta         JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_commissions_partner ON public.partner_commissions(partner_id, status);

CREATE TABLE IF NOT EXISTS public.commission_rules (
  id           BIGSERIAL PRIMARY KEY,
  event_type   commission_event NOT NULL,
  min_amount   NUMERIC(10,2) DEFAULT 0,
  max_amount   NUMERIC(10,2),
  rate_flat    NUMERIC(10,2),
  rate_percent NUMERIC(5,2),
  note         TEXT
);

CREATE TABLE IF NOT EXISTS public.partner_payouts (
  id            BIGSERIAL PRIMARY KEY,
  partner_id    BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount        NUMERIC(10,2) NOT NULL,
  bank_details  JSONB NOT NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'pending',
  processed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- EMPLOYER CREDIT LEDGER ----------
CREATE TABLE IF NOT EXISTS public.employer_credit_ledger (
  id           BIGSERIAL PRIMARY KEY,
  employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  delta        INT NOT NULL,
  reason       VARCHAR(64) NOT NULL,
  ref_id       BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- ADMIN ACTIVITY LOG ----------
CREATE TABLE IF NOT EXISTS public.admin_activity_log (
  id          BIGSERIAL PRIMARY KEY,
  admin_id    BIGINT REFERENCES public.users(id),
  action      VARCHAR(128) NOT NULL,
  target_type VARCHAR(64),
  target_id   BIGINT,
  meta        JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- ANALYTICS DAILY ----------
CREATE TABLE IF NOT EXISTS public.analytics_daily (
  day                 DATE PRIMARY KEY,
  new_candidates      INT DEFAULT 0,
  new_employers       INT DEFAULT 0,
  jobs_posted         INT DEFAULT 0,
  applications        INT DEFAULT 0,
  hires               INT DEFAULT 0,
  revenue             NUMERIC(12,2) DEFAULT 0
);

-- ---------- RLS ----------
ALTER TABLE public.users                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employers             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_commissions   ENABLE ROW LEVEL SECURITY;

-- Helper: map auth.uid() → users.id
CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS BIGINT LANGUAGE SQL STABLE AS $$
  SELECT id FROM public.users WHERE auth_id = auth.uid() LIMIT 1;
$$;

-- Jobs are publicly readable when active
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS jobs_public_read ON public.jobs;
CREATE POLICY jobs_public_read ON public.jobs FOR SELECT USING (status = 'active');

DROP POLICY IF EXISTS users_self ON public.users;
CREATE POLICY users_self ON public.users FOR ALL
  USING (auth_id = auth.uid())
  WITH CHECK (auth_id = auth.uid());

DROP POLICY IF EXISTS cp_self ON public.candidate_profiles;
CREATE POLICY cp_self ON public.candidate_profiles FOR ALL
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

DROP POLICY IF EXISTS emp_self ON public.employers;
CREATE POLICY emp_self ON public.employers FOR ALL
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

DROP POLICY IF EXISTS app_candidate ON public.applications;
CREATE POLICY app_candidate ON public.applications FOR SELECT
  USING (candidate_id = public.current_user_id());

DROP POLICY IF EXISTS app_candidate_ins ON public.applications;
CREATE POLICY app_candidate_ins ON public.applications FOR INSERT
  WITH CHECK (candidate_id = public.current_user_id());

DROP POLICY IF EXISTS resumes_self ON public.resumes;
CREATE POLICY resumes_self ON public.resumes FOR ALL
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

DROP POLICY IF EXISTS saved_self ON public.saved_jobs;
CREATE POLICY saved_self ON public.saved_jobs FOR ALL
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

DROP POLICY IF EXISTS notif_self ON public.notifications;
CREATE POLICY notif_self ON public.notifications FOR SELECT
  USING (user_id = public.current_user_id());

DROP POLICY IF EXISTS pay_self ON public.payments;
CREATE POLICY pay_self ON public.payments FOR SELECT
  USING (user_id = public.current_user_id());

DROP POLICY IF EXISTS comm_self ON public.partner_commissions;
CREATE POLICY comm_self ON public.partner_commissions FOR SELECT
  USING (partner_id = public.current_user_id());

-- Service role bypasses RLS automatically; API uses service-role key for elevated writes.
