-- ============================================================
-- BD (Business Development) Partner KYC profiles
-- Stores verification documents submitted during BD Partner registration.
-- Linked 1:1 to public.users where role = 'bd_partner'.
--
-- Mirrors arc_profiles (0009) but for field-sales partners who bring
-- employers rather than run a registration centre: identity is proven with
-- Aadhaar + PAN, and payout/bank details are captured up front.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.bd_profiles (
  id                  BIGSERIAL PRIMARY KEY,
  user_id             BIGINT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  -- Where the partner sells / operates (city or region)
  area_of_operation   VARCHAR(255) NOT NULL,

  -- Identity KYC
  aadhar_number       VARCHAR(12)  NOT NULL,      -- 12-digit Aadhaar, stored encrypted in prod
  aadhar_photo        TEXT,                       -- base64 data-URL for MVP; migrate to Storage URL in prod
  pan_number          VARCHAR(10)  NOT NULL,      -- 10-char PAN (ABCDE1234F)
  pan_photo           TEXT,                       -- base64 data-URL for MVP

  -- Firm details — optional (many BD partners are individuals)
  company_name        VARCHAR(255),
  gst_number          VARCHAR(15),                -- GSTIN — optional

  -- Bank details for commission payouts
  bank_account_name   VARCHAR(255),
  bank_account_number VARCHAR(34),
  bank_ifsc           VARCHAR(15),

  -- Verification workflow (shares the verification_status enum with arc_profiles)
  verification_status verification_status NOT NULL DEFAULT 'pending',
  verified_by         BIGINT REFERENCES public.users(id),
  verified_at         TIMESTAMPTZ,
  rejection_reason    TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bd_profiles_status ON public.bd_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_bd_profiles_user   ON public.bd_profiles(user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_bd_profiles_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_bd_profiles_updated_at ON public.bd_profiles;
CREATE TRIGGER trg_bd_profiles_updated_at
  BEFORE UPDATE ON public.bd_profiles
  FOR EACH ROW EXECUTE FUNCTION update_bd_profiles_updated_at();

-- SECURITY: this table holds Aadhaar + PAN PII. The 0015 RLS lockdown only
-- covered tables that existed at the time, so a table created afterwards must
-- enable RLS + deny-all itself. The API uses the service role (bypasses RLS);
-- the browser anon key must never read this table directly.
ALTER TABLE public.bd_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bd_profiles_deny_all ON public.bd_profiles;
CREATE POLICY bd_profiles_deny_all ON public.bd_profiles
  FOR ALL TO authenticated, anon USING (false) WITH CHECK (false);
