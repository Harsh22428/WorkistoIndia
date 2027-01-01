ALTER TABLE public.device_tokens
  ADD COLUMN IF NOT EXISTS registration_id uuid,
  ADD COLUMN IF NOT EXISTS revocation_digest text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_device_tokens_registration ON public.device_tokens(registration_id) WHERE registration_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.keep_candidate_onboarding_progress()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.onboarding_step := greatest(OLD.onboarding_step, NEW.onboarding_step);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_candidate_onboarding_progress ON public.candidate_profiles;
CREATE TRIGGER trg_candidate_onboarding_progress BEFORE UPDATE OF onboarding_step ON public.candidate_profiles
FOR EACH ROW EXECUTE FUNCTION public.keep_candidate_onboarding_progress();
