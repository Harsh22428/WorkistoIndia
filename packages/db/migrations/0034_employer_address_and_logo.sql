-- ============================================================
-- 0034_employer_address_and_logo.sql
-- employers.location now holds the company's FULL postal address
-- (street, area, city, state, PIN) instead of a short "City, State"
-- string, so admins can verify a company is real. VARCHAR(255) is too
-- tight for that, and company_logo now stores a Supabase Storage public
-- URL (uploaded file) rather than a hand-typed URL — also longer than
-- the old 500-char cap needs to be safe.
-- ============================================================

ALTER TABLE public.employers
  ALTER COLUMN location TYPE TEXT,
  ALTER COLUMN company_logo TYPE TEXT;
