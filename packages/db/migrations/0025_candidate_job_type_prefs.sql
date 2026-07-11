-- ============================================================
-- Feature: Candidate Job Type Preferences
-- Lets a candidate record which job_categories they've worked in before
-- and which they want to work in next (two separate arrays — experience
-- vs aspiration can differ, e.g. delivery experience wanting to move
-- into sales). Reuses the existing job_sectors/job_categories/job_roles
-- taxonomy (0010) rather than free-text tags, for consistency with how
-- employers already categorize jobs.
-- ============================================================

ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS experience_category_ids INT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS preferred_category_ids  INT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_candidate_experience_categories ON public.candidate_profiles USING gin(experience_category_ids);
CREATE INDEX IF NOT EXISTS idx_candidate_preferred_categories  ON public.candidate_profiles USING gin(preferred_category_ids);
