-- ============================================================
-- ARC (Authorized Registration Center) KYC profiles
-- Stores verification documents submitted during ARC registration.
-- Linked 1:1 to public.users where role = 'registration_partner'.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.arc_profiles (
  id                  BIGSERIAL PRIMARY KEY,
  user_id             BIGINT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  -- Centre identity
  center_name         VARCHAR(255),
  address             TEXT NOT NULL,

  -- KYC documents
  aadhar_number       VARCHAR(12)  NOT NULL,      -- 12-digit Aadhaar, stored encrypted in prod
  center_reg_number   VARCHAR(100),               -- CSC ID / JSK number / Shops Reg. etc.
  gst_number          VARCHAR(15),                -- GSTIN — optional (many small centers unregistered)

  -- Centre photo — base64 data-URL for MVP; migrate to Supabase Storage URL in prod
  center_photo        TEXT,

  -- Verification workflow
  verification_status verification_status NOT NULL DEFAULT 'pending',
  verified_by         BIGINT REFERENCES public.users(id),
  verified_at         TIMESTAMPTZ,
  rejection_reason    TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_arc_profiles_status ON public.arc_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_arc_profiles_user   ON public.arc_profiles(user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_arc_profiles_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_arc_profiles_updated_at ON public.arc_profiles;
CREATE TRIGGER trg_arc_profiles_updated_at
  BEFORE UPDATE ON public.arc_profiles
  FOR EACH ROW EXECUTE FUNCTION update_arc_profiles_updated_at();
