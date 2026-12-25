ALTER TABLE public.email_otp_codes DROP CONSTRAINT IF EXISTS email_otp_codes_purpose_check;
ALTER TABLE public.email_otp_codes ADD CONSTRAINT email_otp_codes_purpose_check CHECK (purpose IN ('signup', 'reset', 'deletion'));

CREATE TABLE IF NOT EXISTS public.candidate_deletion_requests (
  receipt uuid PRIMARY KEY,
  candidate_id bigint UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed')),
  requested_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at timestamptz,
  reviewed_by bigint REFERENCES public.users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  CHECK (status <> 'completed' OR candidate_id IS NULL)
);
ALTER TABLE public.candidate_deletion_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.candidate_deletion_requests FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.candidate_deletion_requests TO service_role;
CREATE INDEX IF NOT EXISTS idx_candidate_deletion_queue ON public.candidate_deletion_requests(status, requested_at, receipt);

-- Even an unexpired client JWT cannot reach candidate data through direct RLS policies after suspension.
DROP POLICY IF EXISTS users_candidate_suspension ON public.users;
CREATE POLICY users_candidate_suspension ON public.users AS RESTRICTIVE FOR ALL TO authenticated
  USING (role <> 'candidate' OR status <> 'suspended')
  WITH CHECK (role <> 'candidate' OR status <> 'suspended');

CREATE OR REPLACE FUNCTION public.check_device_registration_account()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.users WHERE id = NEW.user_id AND status <> 'suspended' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'account_suspended' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_device_registration_account ON public.device_tokens;
CREATE TRIGGER trg_device_registration_account BEFORE INSERT OR UPDATE ON public.device_tokens
FOR EACH ROW EXECUTE FUNCTION public.check_device_registration_account();

CREATE OR REPLACE FUNCTION public.queue_candidate_deletion(p_candidate_id bigint, p_receipt uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  account public.users%ROWTYPE;
  entry public.candidate_deletion_requests%ROWTYPE;
BEGIN
  SELECT * INTO account FROM public.users WHERE id = p_candidate_id AND role = 'candidate' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'forbidden'); END IF;
  SELECT * INTO entry FROM public.candidate_deletion_requests WHERE candidate_id = p_candidate_id;
  IF FOUND THEN RETURN jsonb_build_object('receipt', entry.receipt, 'status', entry.status); END IF;
  IF account.status = 'suspended' THEN RETURN jsonb_build_object('error', 'account_suspended'); END IF;

  INSERT INTO public.candidate_deletion_requests (candidate_id, receipt) VALUES (p_candidate_id, p_receipt) RETURNING * INTO entry;
  UPDATE public.users SET status = 'suspended' WHERE id = p_candidate_id;
  DELETE FROM public.device_tokens WHERE user_id = p_candidate_id;
  RETURN jsonb_build_object('receipt', entry.receipt, 'status', entry.status);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.queue_candidate_deletion(bigint, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_candidate_deletion(bigint, uuid) TO service_role;
