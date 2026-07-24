-- ============================================================
-- 0033 — Reformat existing partner referral codes
--
-- Converts existing ARC/BD partner codes to the new format:
--   first name (uppercase, alphanumeric, max 12 chars) + 3-digit sequence + role suffix
--   A = registration_partner (ARC)
--   B = bd_partner
--
-- WARNING: old shared codes stop working after this runs. Partners must
-- share their new codes. Existing referred_by links are NOT affected.
-- ============================================================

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
    SELECT id, name, role, referral_code
    FROM public.users
    WHERE role IN ('registration_partner', 'bd_partner')
    ORDER BY id
  LOOP
    -- Skip if the code already follows the new format (ends in A or B).
    IF r.referral_code IS NOT NULL AND r.referral_code ~ '^[A-Z0-9]+[0-9]{3}[AB]$' THEN
      CONTINUE;
    END IF;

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
