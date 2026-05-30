-- Mobile verification flag. Google-auth users register without a mobile;
-- both they and password signups must verify by OTP before reaching dashboards.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS mobile_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Allow mobile to be NULL so Google signups can complete /sync before verifying.
ALTER TABLE public.users
  ALTER COLUMN mobile DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_mobile_verified ON public.users(mobile_verified);
