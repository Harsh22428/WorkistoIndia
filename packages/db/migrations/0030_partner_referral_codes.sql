-- ============================================================
-- 0030 — Multi-role partner referral codes
--
-- ARC + BD partners get a stored, unique referral code (NAME + 3 digits,
-- e.g. "Sharma Jan Seva Kendra" → SHAR123). Entered optionally on the
-- candidate / employer / ARC register forms. A point (a count, not money)
-- is awarded to the referrer ONLY when the referred person completes their
-- profile, recorded in partner_commissions (event_type='verified_profile').
-- Strict role rules are enforced in the API:
--   ARC code → candidate registration only
--   BD  code → employer or ARC registration only
-- ============================================================

-- The referral code identifies the REFERRER, who is always a users row (both
-- ARC and BD share the users table), so the code lives on users — a single
-- SELECT id, role FROM users WHERE referral_code = $1 resolves any code and
-- gives the referrer's role for the strict-combo check.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS referral_code VARCHAR(16);

-- No two partners share a code. Partial: only rows that have a code.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code
  ON public.users(referral_code)
  WHERE referral_code IS NOT NULL;

-- Idempotency guard: a referred user can only ever award their referrer ONE
-- completion point, even if multiple completion triggers fire (profile saved
-- twice, admin re-verifies). Points are partner_commissions rows with
-- event_type='verified_profile'; reference_id = the referred users.id.
CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_commissions_one_award_per_ref
  ON public.partner_commissions(reference_id)
  WHERE event_type = 'verified_profile';

-- Backfill: generate codes for existing ARC/BD partners that don't have one.
-- Base = first name (uppercase, alphanumeric, max 12 chars; fallback 'PART');
-- suffix = 3-digit zero-padded sequence + role letter (A for ARC, B for BD),
-- incremented until the code is free.
DO $$
DECLARE
  r         RECORD;
  base      VARCHAR(12);
  seq       INT := 1;
  candidate VARCHAR(16);
  role_suffix CHAR(1);
  first_name TEXT;
BEGIN
  FOR r IN
    SELECT id, name, role
    FROM public.users
    WHERE role IN ('registration_partner', 'bd_partner')
      AND referral_code IS NULL
    ORDER BY id
  LOOP
    first_name := SPLIT_PART(COALESCE(r.name, 'PARTNER'), ' ', 1);
    base := UPPER(REGEXP_REPLACE(first_name, '[^A-Z0-9]', '', 'g'));
    IF LENGTH(base) = 0 THEN base := 'PART'; END IF;
    IF LENGTH(base) > 12 THEN base := LEFT(base, 12); END IF;
    role_suffix := CASE WHEN r.role = 'registration_partner' THEN 'A' ELSE 'B' END;

    LOOP
      candidate := base || LPAD(seq::TEXT, 3, '0') || role_suffix;
      seq := seq + 1;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.users WHERE referral_code = candidate);
    END LOOP;

    UPDATE public.users SET referral_code = candidate WHERE id = r.id;
  END LOOP;
END $$;
