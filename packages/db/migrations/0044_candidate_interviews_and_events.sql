ALTER TABLE public.interviews
  ADD COLUMN IF NOT EXISTS documents_to_bring text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS instructions text,
  ADD COLUMN IF NOT EXISTS share_contact boolean NOT NULL DEFAULT false;

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS event_key text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_event
  ON public.notifications(user_id, event_key) WHERE event_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public._on_application_status_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, extensions AS $$
BEGIN
  IF NEW.application_status IS DISTINCT FROM OLD.application_status THEN
    PERFORM public._post_internal('/api/internal/application-status', jsonb_build_object(
      'application_id', NEW.id,
      'new_status', NEW.application_status::text,
      'event_at', NEW.updated_at
    ));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_candidate_interview(p_employer_id bigint, p_application_id bigint, p_details jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  selected public.applications%ROWTYPE;
  interview public.interviews%ROWTYPE;
  shortlisted_at timestamptz;
BEGIN
  SELECT a.* INTO selected FROM public.applications a
  JOIN public.jobs j ON j.id = a.job_id
  WHERE a.id = p_application_id AND j.employer_id = p_employer_id
  FOR UPDATE OF a;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'application_not_found'); END IF;
  IF selected.application_status IN ('rejected', 'hired') THEN
    RETURN jsonb_build_object('error', 'application_not_eligible');
  END IF;

  INSERT INTO public.interviews (application_id, candidate_id, scheduled_at, mode, location, link, documents_to_bring, instructions, share_contact)
  VALUES (selected.id, selected.candidate_id, (p_details->>'scheduled_at')::timestamptz, p_details->>'mode',
    p_details->>'location', p_details->>'link', ARRAY(SELECT jsonb_array_elements_text(p_details->'documents_to_bring')),
    p_details->>'instructions', COALESCE((p_details->>'share_contact')::boolean, false))
  RETURNING * INTO interview;

  UPDATE public.applications SET application_status = 'shortlisted', updated_at = CURRENT_TIMESTAMP
  WHERE id = selected.id AND application_status IN ('applied', 'viewed')
  RETURNING updated_at INTO shortlisted_at;
  RETURN jsonb_build_object('interview', to_jsonb(interview), 'shortlisted_at', shortlisted_at);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_candidate_interview(bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_candidate_interview(bigint, bigint, jsonb) TO service_role;

-- Preserve the existing notification template IDs and remove automatic phone sharing.
UPDATE public.notification_templates
SET body_en = 'You have been shortlisted for {{job_title}} at {{company}}. Open Jobodaya for updates.',
    body_hi = 'आप {{company}} में {{job_title}} के लिए चुने गए हैं। जानकारी के लिए Jobodaya खोलें।'
WHERE key = 'app_shortlisted';

UPDATE public.notifications n
SET meta = n.meta - 'employer_phone',
    message = CASE WHEN u.locale = 'hi' THEN 'आप चुने गए हैं। जानकारी के लिए Jobodaya खोलें।'
                   ELSE 'You have been shortlisted. Open Jobodaya for updates.' END
FROM public.users u
WHERE n.user_id = u.id AND n.notification_type = 'application_update' AND n.meta ? 'employer_phone';
