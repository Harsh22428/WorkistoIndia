ALTER TABLE public.profile_views ADD COLUMN IF NOT EXISTS viewed_on date;
CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_view_daily_recruiter ON public.profile_views(candidate_id, viewer_id, viewed_on);

CREATE TABLE IF NOT EXISTS public.recruitment_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id bigint NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  sender_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz,
  UNIQUE (application_id, sender_id, request_id)
);
CREATE INDEX IF NOT EXISTS idx_recruitment_messages_thread ON public.recruitment_messages(application_id, id DESC);

CREATE TABLE IF NOT EXISTS public.recruitment_blocks (
  application_id bigint NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  actor_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, actor_id)
);

CREATE TABLE IF NOT EXISTS public.recruitment_message_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message_id bigint NOT NULL REFERENCES public.recruitment_messages(id) ON DELETE CASCADE,
  reporter_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('harassment', 'fraud', 'other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by bigint REFERENCES public.users(id) ON DELETE SET NULL,
  UNIQUE (message_id, reporter_id)
);

CREATE TABLE IF NOT EXISTS public.internship_invites (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_id bigint NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  candidate_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, candidate_id)
);

ALTER TABLE public.recruitment_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruitment_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruitment_message_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internship_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recruitment_messages, public.recruitment_blocks, public.recruitment_message_reports, public.internship_invites FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recruitment_messages, public.recruitment_message_reports TO service_role;
GRANT SELECT, INSERT, DELETE ON public.recruitment_blocks TO service_role;
GRANT SELECT, INSERT, DELETE ON public.internship_invites TO service_role;
GRANT DELETE ON public.recruitment_messages TO service_role;
GRANT USAGE ON SEQUENCE public.recruitment_messages_id_seq, public.recruitment_message_reports_id_seq, public.internship_invites_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.recruitment_thread_access(p_application bigint, p_actor bigint)
RETURNS TABLE (recipient_id bigint, is_candidate boolean, can_send boolean, blocked_by_me boolean, blocked boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT CASE WHEN a.candidate_id = p_actor THEN e.user_id ELSE a.candidate_id END,
    a.candidate_id = p_actor,
    a.application_status = 'shortlisted' AND j.status = 'active' AND NOT j.hidden_by_plan
      AND (j.job_type <> 'walk_in' OR j.walkin_end_date IS NULL OR j.walkin_end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
      AND c.status <> 'suspended' AND u.status <> 'suspended',
    EXISTS (SELECT 1 FROM public.recruitment_blocks b WHERE b.application_id = a.id AND b.actor_id = p_actor),
    EXISTS (SELECT 1 FROM public.recruitment_blocks b WHERE b.application_id = a.id)
  FROM public.applications a
  JOIN public.jobs j ON j.id = a.job_id
  JOIN public.employers e ON e.id = j.employer_id
  JOIN public.users c ON c.id = a.candidate_id
  JOIN public.users u ON u.id = e.user_id
  WHERE a.id = p_application AND p_actor IN (a.candidate_id, e.user_id)
    AND (a.application_status = 'shortlisted' OR EXISTS (SELECT 1 FROM public.recruitment_messages m WHERE m.application_id = a.id));
$$;

CREATE OR REPLACE FUNCTION public.post_recruitment_message(p_application bigint, p_actor bigint, p_request uuid, p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  access record;
  message public.recruitment_messages%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.applications WHERE id = p_application FOR UPDATE;
  SELECT * INTO access FROM public.recruitment_thread_access(p_application, p_actor);
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'thread_unavailable'); END IF;
  SELECT * INTO message FROM public.recruitment_messages WHERE application_id = p_application AND sender_id = p_actor AND request_id = p_request;
  IF FOUND THEN
    IF message.body <> btrim(p_body) THEN RETURN jsonb_build_object('error', 'message_conflict'); END IF;
  ELSE
    IF NOT access.can_send OR access.blocked THEN RETURN jsonb_build_object('error', 'chat_read_only'); END IF;
    INSERT INTO public.recruitment_messages (application_id, sender_id, request_id, body)
      VALUES (p_application, p_actor, p_request, btrim(p_body)) RETURNING * INTO message;
  END IF;
  RETURN jsonb_build_object('id', message.id, 'recipient_id', access.recipient_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_recruitment_block(p_application bigint, p_actor bigint, p_blocked boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.applications WHERE id = p_application FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.recruitment_thread_access(p_application, p_actor)) THEN RETURN false; END IF;
  IF p_blocked THEN
    INSERT INTO public.recruitment_blocks (application_id, actor_id) VALUES (p_application, p_actor) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.recruitment_blocks WHERE application_id = p_application AND actor_id = p_actor;
  END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_internship_invite(p_job bigint, p_candidate bigint, p_actor bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  employer bigint;
  invite_id bigint;
BEGIN
  SELECT j.employer_id INTO employer FROM public.jobs j JOIN public.employers e ON e.id = j.employer_id
   WHERE j.id = p_job AND e.user_id = p_actor AND j.job_type = 'internship' AND j.status = 'active' AND NOT j.hidden_by_plan
   FOR SHARE OF j;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'internship_unavailable'); END IF;
  PERFORM 1 FROM public.users WHERE id = p_candidate AND role = 'candidate' AND status = 'active' FOR SHARE;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = p_candidate AND j.employer_id = employer) THEN
    RETURN jsonb_build_object('error', 'candidate_unavailable');
  END IF;
  INSERT INTO public.internship_invites (job_id, candidate_id) VALUES (p_job, p_candidate) ON CONFLICT DO NOTHING RETURNING id INTO invite_id;
  IF invite_id IS NULL THEN SELECT id INTO invite_id FROM public.internship_invites WHERE job_id = p_job AND candidate_id = p_candidate; END IF;
  RETURN jsonb_build_object('id', invite_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.recruitment_thread_access(bigint, bigint), public.post_recruitment_message(bigint, bigint, uuid, text), public.set_recruitment_block(bigint, bigint, boolean), public.send_internship_invite(bigint, bigint, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recruitment_thread_access(bigint, bigint), public.post_recruitment_message(bigint, bigint, uuid, text), public.set_recruitment_block(bigint, bigint, boolean), public.send_internship_invite(bigint, bigint, bigint) TO service_role;

INSERT INTO public.notification_templates (key, title_en, body_en, title_hi, body_hi, type, channels) VALUES
  ('recruitment_message','Application message','You have a new message about an application.','आवेदन का संदेश','आपके आवेदन के बारे में एक नया संदेश है।','application_update','{push}'),
  ('internship_invitation','Internship invitation','An employer invited you to review an internship.','इंटर्नशिप का निमंत्रण','एक नियोक्ता ने आपको इंटर्नशिप देखने के लिए आमंत्रित किया है।','application_update','{push}')
ON CONFLICT (key) DO NOTHING;
