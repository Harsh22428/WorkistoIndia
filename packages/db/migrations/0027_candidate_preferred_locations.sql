-- ============================================================
-- Candidate Preferred Work Locations (profile wizard step 6)
--
-- candidate_profiles.preferred_locations holds up to 3 {state, city}
-- pairs picked via the state → city cascade (same INDIAN_STATES +
-- district-suggestion pattern as job posts, migration 0021). The app
-- layer enforces the max-3 limit and row completeness; JSONB stays
-- schemaless like work_experiences / additional_education (0026).
--
-- NOTE: onboarding_step now means "highest of 6 wizard steps" (the
-- new Locations step is appended as step 6). The 0026 comment saying
-- (0-4) was already stale at 5 steps.
--
-- The legacy free-text preferred_location column is KEPT:
--   • the API derives it from this array ("Pune, Maharashtra; ...")
--     so resume templates and employer views render coherent data
--   • matching falls back to it (then current_location) for any row
--     whose array is empty — i.e. every existing candidate.
-- No backfill: legacy free text can't be reliably split state/city.
--
-- Additive and idempotent.
-- ============================================================

ALTER TABLE public.candidate_profiles
  ADD COLUMN IF NOT EXISTS preferred_locations JSONB NOT NULL DEFAULT '[]';  -- [{state, city}], max 3
