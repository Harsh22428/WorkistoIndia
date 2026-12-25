ALTER TABLE public.interviews ADD COLUMN attendance text CHECK (attendance IN ('coming','not_coming'));
REVOKE INSERT, UPDATE, DELETE ON public.interviews FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.respond_to_interview(p_candidate bigint, p_interview bigint, p_response text)
RETURNS text LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  UPDATE public.interviews i SET attendance = p_response
  FROM public.applications a JOIN public.jobs j ON j.id = a.job_id
  WHERE i.id = p_interview AND i.candidate_id = p_candidate AND a.candidate_id = p_candidate
    AND a.id = i.application_id AND a.application_status = 'shortlisted' AND j.status = 'active'
    AND i.scheduled_at > now() AND p_response IN ('coming','not_coming')
  RETURNING i.attendance;
$$;
REVOKE ALL ON FUNCTION public.respond_to_interview(bigint,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_interview(bigint,bigint,text) TO service_role;

CREATE OR REPLACE FUNCTION public.create_due_interview_reminders()
RETURNS TABLE(notification_id bigint, recipient_id bigint, title text, body text, locale text)
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  WITH eligible AS (
    SELECT i.id, i.application_id, i.candidate_id, i.scheduled_at,
           CASE WHEN u.locale = 'hi' THEN 'hi' ELSE 'en' END AS lang,
           concat('interview-reminder:', i.id, ':', extract(epoch FROM i.scheduled_at)) AS receipt
    FROM public.interviews i
    JOIN public.applications a ON a.id = i.application_id AND a.candidate_id = i.candidate_id
    JOIN public.jobs j ON j.id = a.job_id
    JOIN public.users u ON u.id = i.candidate_id
    WHERE i.attendance IS DISTINCT FROM 'not_coming' AND i.scheduled_at > now() AND i.scheduled_at <= now() + interval '12 hours'
      AND a.application_status = 'shortlisted' AND j.status = 'active' AND u.status = 'active'
  ), due AS (
    SELECT e.* FROM eligible e WHERE NOT EXISTS (
      SELECT 1 FROM public.notifications n WHERE n.user_id = e.candidate_id AND n.event_key = e.receipt
    ) ORDER BY e.scheduled_at, e.id LIMIT 200
  ), inserted AS (
    INSERT INTO public.notifications(user_id, title, message, notification_type, event_key, meta)
    SELECT candidate_id,
      CASE lang WHEN 'hi' THEN 'आगामी इंटरव्यू' ELSE 'Upcoming interview' END,
      CASE lang WHEN 'hi' THEN 'आपका इंटरव्यू अगले 12 घंटों में है। समय और जानकारी देखें।'
        ELSE 'Your interview is within 12 hours. Open the details for the time and joining instructions.' END,
      'interview', receipt, jsonb_build_object('application_id', application_id, 'interview_id', id)
    FROM due ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING notifications.id, notifications.user_id, notifications.title, notifications.message, notifications.event_key
  )
  SELECT n.id, n.user_id, n.title::text, n.message, d.lang FROM inserted n JOIN due d ON d.receipt = n.event_key;
$$;
REVOKE ALL ON FUNCTION public.create_due_interview_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_due_interview_reminders() TO service_role;
