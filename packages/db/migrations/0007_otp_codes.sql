-- Self-hosted OTP for mobile verification at signup.
-- Codes are stored as SHA-256 hashes peppered with OTP_PEPPER (server-side env).
-- Plaintext OTP is never persisted or logged.
--
-- One row per send. /verify-otp consults the most recent unconsumed row
-- per mobile, increments `attempts`, marks `consumed_at` on success.
-- Rate limit (3 sends / 15 min) is computed by counting rows with
-- created_at > now() - interval '15 minutes' for the same mobile.

CREATE TABLE IF NOT EXISTS public.otp_codes (
  id           BIGSERIAL PRIMARY KEY,
  mobile       VARCHAR(15) NOT NULL,
  code_hash    TEXT        NOT NULL,
  channel      VARCHAR(16) NOT NULL,            -- 'whatsapp' | 'sms'
  attempts     INTEGER     NOT NULL DEFAULT 0,  -- failed verify attempts
  expires_at   TIMESTAMPTZ NOT NULL,
  consumed_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_codes_mobile_created
  ON public.otp_codes (mobile, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_otp_codes_active
  ON public.otp_codes (mobile)
  WHERE consumed_at IS NULL;

-- RLS: this table is server-only. Service role bypasses RLS; deny all to
-- anon/authenticated to prevent client-side reads via the anon key.
ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS otp_codes_deny_all ON public.otp_codes;
CREATE POLICY otp_codes_deny_all ON public.otp_codes
  FOR ALL TO authenticated, anon USING (false) WITH CHECK (false);
