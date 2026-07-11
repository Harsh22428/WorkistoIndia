-- ============================================================
-- Candidate Profile Completion Wizard
--
-- Adds the fields collected by the new step-by-step candidate onboarding
-- wizard (dashboard "Complete Your Profile" widget):
--   Step 1 — Personal Details: dob, gender, profile photo
--   Step 2 — Education: highest qualification/branch/college + repeatable
--            additional education entries (diplomas, certifications, etc.)
--   Step 3 — Professional Summary & Experience: fresher/experienced branch
--            + repeatable work experience entries
--   onboarding_step tracks the highest step completed so the wizard can
--   resume where the candidate left off.
-- (Step 3.5 Job Type and Step 4 Skills already exist — 0025 and 0001.)
-- Everything is additive and optional. Idempotent.
-- ============================================================

DO $$ BEGIN
  CREATE TYPE gender AS ENUM ('male', 'female', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE candidate_type AS ENUM ('fresher', 'experienced');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS dob                    DATE,
  ADD COLUMN IF NOT EXISTS gender                 gender,
  ADD COLUMN IF NOT EXISTS photo_url               TEXT,               -- storage path (private bucket), like resume_file
  ADD COLUMN IF NOT EXISTS highest_qualification   TEXT,
  ADD COLUMN IF NOT EXISTS branch_specialization   TEXT,
  ADD COLUMN IF NOT EXISTS college_name            TEXT,
  ADD COLUMN IF NOT EXISTS additional_education    JSONB NOT NULL DEFAULT '[]',  -- [{course_name, institute_name, completion_year}]
  ADD COLUMN IF NOT EXISTS candidate_type          candidate_type,
  ADD COLUMN IF NOT EXISTS professional_summary    TEXT,
  ADD COLUMN IF NOT EXISTS work_experiences        JSONB NOT NULL DEFAULT '[]',  -- [{company_name, job_title, employment_type, is_current, location, start_date, end_date, exp_years, exp_months, description}]
  ADD COLUMN IF NOT EXISTS onboarding_step         SMALLINT NOT NULL DEFAULT 0;  -- highest wizard step completed (0-4)
