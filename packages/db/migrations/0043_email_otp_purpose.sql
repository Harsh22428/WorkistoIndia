ALTER TABLE public.email_otp_codes
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'signup'
  CHECK (purpose IN ('signup', 'reset'));

CREATE INDEX IF NOT EXISTS idx_email_otp_codes_purpose_created
  ON public.email_otp_codes (email, purpose, created_at DESC, id DESC);
