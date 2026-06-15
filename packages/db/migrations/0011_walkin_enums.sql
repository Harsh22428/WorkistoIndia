-- ============================================================
-- Enum values for the walk-in jobs feature.
--
-- These live in their OWN migration (sorts before 0011_walkin_jobs.sql:
-- "enums" < "jobs") so the new enum values are COMMITTED before any later
-- migration uses them. Postgres forbids using a freshly ADD VALUE'd enum
-- label in the same transaction that added it, and the migrate runner wraps
-- each file in a single BEGIN/COMMIT — so the user and the value cannot share
-- a file.
-- ============================================================

ALTER TYPE job_type          ADD VALUE IF NOT EXISTS 'walk_in';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'walkin_alert';
