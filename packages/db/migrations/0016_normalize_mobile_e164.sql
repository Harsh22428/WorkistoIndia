-- Normalize existing user mobile numbers to E.164 (+91XXXXXXXXXX).
--
-- Historically users.mobile was stored verbatim (z.string().min(7).max(15)) so
-- the same number could be saved as "9876543210", "+91 98765 43210",
-- "919876543210", etc. New writes are normalized in app code (IndianMobileSchema);
-- this brings the existing rows in line so login-by-mobile can match exactly.
--
-- Conservative: only rewrite rows whose digits form a valid 10-digit Indian
-- mobile (last 10 digits start 6–9) once non-digits are stripped and an optional
-- 91/0 country/trunk prefix is removed. Anything else (junk, non-Indian, already
-- E.164) is left untouched. Idempotent — re-running changes nothing.

UPDATE public.users
SET mobile = '+91' || RIGHT(REGEXP_REPLACE(mobile, '\D', '', 'g'), 10)
WHERE mobile IS NOT NULL
  -- not already in canonical E.164 form
  AND mobile !~ '^\+91[6-9][0-9]{9}$'
  -- digit count is 10, 11 (0-prefix), or 12 (91-prefix)
  AND LENGTH(REGEXP_REPLACE(mobile, '\D', '', 'g')) IN (10, 11, 12)
  -- and (for 11/12-digit inputs) the prefix is the expected trunk/country code
  AND (
    LENGTH(REGEXP_REPLACE(mobile, '\D', '', 'g')) = 10
    OR LEFT(REGEXP_REPLACE(mobile, '\D', '', 'g'), 1) = '0'
    OR LEFT(REGEXP_REPLACE(mobile, '\D', '', 'g'), 2) = '91'
  )
  -- the resulting 10-digit number is a valid Indian mobile (starts 6–9)
  AND RIGHT(REGEXP_REPLACE(mobile, '\D', '', 'g'), 10) ~ '^[6-9][0-9]{9}$';
