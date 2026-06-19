-- Self-hosted EMAIL OTP for email verification at signup (sent via Resend).
-- Mirrors otp_codes (mobile) but keyed by email. Codes are stored as SHA-256
-- hashes peppered with OTP_PEPPER (server-side env). Plaintext is never stored.
--
-- One row per send. /verify-email-otp consults the most recent unconsumed row
-- per email, increments `attempts`, marks `consumed_at` on success.
-- Rate limit (3 sends / 15 min) is computed by counting rows with
-- created_at > now() - interval '15 minutes' for the same email.

CREATE TABLE IF NOT EXISTS public.email_otp_codes (
  id           BIGSERIAL    PRIMARY KEY,
  email        VARCHAR(255) NOT NULL,
  code_hash    TEXT         NOT NULL,
  attempts     INTEGER      NOT NULL DEFAULT 0,  -- failed verify attempts
  expires_at   TIMESTAMPTZ  NOT NULL,
  consumed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_otp_codes_email_created
  ON public.email_otp_codes (email, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_otp_codes_active
  ON public.email_otp_codes (email)
  WHERE consumed_at IS NULL;

-- RLS: server-only. Service role bypasses RLS; deny all to anon/authenticated
-- so the email codes can never be read via the anon key.
ALTER TABLE public.email_otp_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_otp_codes_deny_all ON public.email_otp_codes;
CREATE POLICY email_otp_codes_deny_all ON public.email_otp_codes
  FOR ALL TO authenticated, anon USING (false) WITH CHECK (false);

-- Mark when a user has verified their email via OTP (parallels mobile_verified).
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
