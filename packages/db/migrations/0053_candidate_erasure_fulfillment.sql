ALTER TABLE public.candidate_deletion_requests
  ADD COLUMN IF NOT EXISTS policy_reference text,
  ADD COLUMN IF NOT EXISTS evidence_reference text,
  ADD COLUMN IF NOT EXISTS completed_by bigint REFERENCES public.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.complete_candidate_erasure(
  p_receipt uuid, p_candidate bigint, p_operator bigint, p_policy text, p_evidence text, p_hiring_mode text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  request public.candidate_deletion_requests%ROWTYPE;
  account public.users%ROWTYPE;
BEGIN
  SELECT * INTO request FROM public.candidate_deletion_requests WHERE receipt = p_receipt FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','deletion_request_not_found'); END IF;
  IF request.status = 'completed' THEN RETURN jsonb_build_object('ok',true); END IF;
  IF request.status <> 'processing' OR request.candidate_id IS DISTINCT FROM p_candidate
    OR p_hiring_mode IS NULL OR p_hiring_mode NOT IN ('erase','anonymize') OR COALESCE(p_policy,'') = '' OR COALESCE(p_evidence,'') = '' THEN
    RETURN jsonb_build_object('error','erasure_not_ready');
  END IF;
  SELECT * INTO account FROM public.users WHERE id = p_candidate AND role = 'candidate' AND status = 'suspended' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','erasure_account_unavailable'); END IF;

  DELETE FROM public.device_tokens WHERE user_id = p_candidate;
  DELETE FROM public.saved_jobs WHERE user_id = p_candidate;
  DELETE FROM public.notifications WHERE user_id = p_candidate;
  DELETE FROM public.candidate_profiles WHERE user_id = p_candidate;
  DELETE FROM public.resumes WHERE user_id = p_candidate;
  DELETE FROM public.profile_views WHERE candidate_id = p_candidate OR viewer_id = p_candidate;
  DELETE FROM public.internship_invites WHERE candidate_id = p_candidate;
  DELETE FROM public.candidate_mitra_handoffs WHERE candidate_id = p_candidate;
  DELETE FROM public.email_otp_codes WHERE email = lower(account.email);
  DELETE FROM public.recruitment_messages WHERE application_id IN (SELECT id FROM public.applications WHERE candidate_id = p_candidate);
  DELETE FROM public.recruitment_blocks WHERE application_id IN (SELECT id FROM public.applications WHERE candidate_id = p_candidate);
  DELETE FROM public.mitra_documents WHERE enrollment_id IN (SELECT id FROM public.mitra_enrollments WHERE candidate_id = p_candidate);
  UPDATE public.mitra_enrollments SET candidate_id = NULL,email_key = NULL,mobile_key = NULL,status = 'changes_requested' WHERE candidate_id = p_candidate;
  UPDATE public.mitra_referrals SET referred_user_id = NULL WHERE referred_user_id = p_candidate;

  IF p_hiring_mode = 'erase' THEN
    DELETE FROM public.applications WHERE candidate_id = p_candidate;
  ELSE
    UPDATE public.applications SET screening_responses = '[]' WHERE candidate_id = p_candidate;
    DELETE FROM public.interviews WHERE candidate_id = p_candidate;
  END IF;
  -- Retain a suspended, de-identified row for referenced audit, finance and ARC records.
  UPDATE public.users SET name = NULL,email = NULL,mobile = NULL,password = NULL,auth_id = NULL,
    referral_code = NULL,email_verified = false,mobile_verified = false,last_login_at = NULL
    WHERE id = p_candidate;
  UPDATE public.candidate_deletion_requests SET candidate_id = NULL,status = 'completed',completed_at = now(),
    completed_by = p_operator,policy_reference = p_policy,evidence_reference = p_evidence WHERE receipt = p_receipt;
  RETURN jsonb_build_object('ok',true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_candidate_erasure(uuid, bigint, bigint, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_candidate_erasure(uuid, bigint, bigint, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.check_candidate_file_owner()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.users WHERE id = NEW.user_id AND status <> 'suspended' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'account_suspended' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_resume_active_owner ON public.resumes;
CREATE TRIGGER trg_resume_active_owner BEFORE INSERT ON public.resumes FOR EACH ROW EXECUTE FUNCTION public.check_candidate_file_owner();
DROP TRIGGER IF EXISTS trg_photo_active_owner ON public.candidate_profiles;
CREATE TRIGGER trg_photo_active_owner BEFORE UPDATE OF photo_url ON public.candidate_profiles FOR EACH ROW EXECUTE FUNCTION public.check_candidate_file_owner();
