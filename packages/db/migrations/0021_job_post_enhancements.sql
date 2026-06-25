-- ============================================================
-- Job post enhancements (richer, more "real" job listings).
--
-- Adds optional structured fields employers can fill while posting a job:
--   * vacancies, work mode (onsite/wfh/hybrid)
--   * precise location (area + city + state) — the legacy `location` string is
--     still composed and kept so search/geocode/walk-in logic is untouched
--   * monthly-vs-yearly salary period (existing rows keep 'yearly'; new posts
--     default to 'monthly')
--   * incentives/benefits, job timing + working days + weekly off
--   * security deposit (amount/reason/timing) with an anti-fraud disclaimer
--   * experience range (min/max in months) + fresher/experienced/both
--   * documents/equipment required at joining
-- Plus an employer "poster designation" (who is posting on behalf of the company)
-- and an updated shortlist notification that shares the employer's phone number.
--
-- Everything is additive and optional. Idempotent.
-- ============================================================

-- ---------- Enums ----------
DO $$ BEGIN
  CREATE TYPE work_mode AS ENUM ('onsite', 'wfh', 'hybrid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE salary_period AS ENUM ('monthly', 'yearly');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE experience_level AS ENUM ('fresher', 'experienced', 'both');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE deposit_timing AS ENUM ('before_joining', 'at_joining', 'after_joining');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- Employer: who is posting ----------
ALTER TABLE public.employers
  ADD COLUMN IF NOT EXISTS poster_designation VARCHAR(120);

-- ---------- Jobs: vacancies + work mode ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS vacancies INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS work_mode work_mode NOT NULL DEFAULT 'onsite';

-- ---------- Jobs: precise location ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS area_address TEXT,
  ADD COLUMN IF NOT EXISTS city VARCHAR(120),
  ADD COLUMN IF NOT EXISTS state VARCHAR(120);

-- ---------- Jobs: salary period ----------
-- Add with default 'yearly' so EXISTING rows (entered as yearly) are labelled
-- correctly, then flip the default to 'monthly' for all future posts.
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS salary_period salary_period NOT NULL DEFAULT 'yearly';
ALTER TABLE public.jobs
  ALTER COLUMN salary_period SET DEFAULT 'monthly';

-- ---------- Jobs: incentives / benefits ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS benefits TEXT[] NOT NULL DEFAULT '{}';

-- ---------- Jobs: timing + working days ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS shift_start TIME,
  ADD COLUMN IF NOT EXISTS shift_end TIME,
  ADD COLUMN IF NOT EXISTS working_days VARCHAR(120),
  ADD COLUMN IF NOT EXISTS weekly_off VARCHAR(120);

-- ---------- Jobs: experience range ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS experience_type experience_level,
  ADD COLUMN IF NOT EXISTS experience_min_months INT,
  ADD COLUMN IF NOT EXISTS experience_max_months INT;

-- ---------- Jobs: security deposit ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS has_deposit BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deposit_amount INT,
  ADD COLUMN IF NOT EXISTS deposit_reason TEXT,
  ADD COLUMN IF NOT EXISTS deposit_timing deposit_timing;

-- ---------- Jobs: documents/equipment required at joining ----------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS joining_requirements TEXT[] NOT NULL DEFAULT '{}';

-- ---------- Shortlist notification: share the employer's phone ----------
-- The template already exists in live DBs (seed uses ON CONFLICT DO NOTHING),
-- so update it in place to include the employer contact number for the next
-- round. notifyApplicationStatus() now passes {{employer_phone}}.
UPDATE public.notification_templates SET
  body_en = 'You''ve been shortlisted for {{job_title}} at {{company}}! Contact the employer at {{employer_phone}} for the next round.',
  body_hi = '{{company}} में {{job_title}} के लिए आप शॉर्टलिस्ट हुए! अगले राउंड के लिए नियोक्ता से {{employer_phone}} पर संपर्क करें।'
  WHERE key = 'app_shortlisted';
