CREATE INDEX IF NOT EXISTS application_waiting_since ON public.applications(applied_date, job_id)
  WHERE application_status IN ('applied', 'viewed');

CREATE FUNCTION public.create_application_waiting_reminders()
RETURNS integer LANGUAGE sql SET search_path = '' AS $$
  WITH waiting AS (
    SELECT e.user_id, count(*) AS total, max(a.id) AS newest
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    JOIN public.employers e ON e.id = j.employer_id
    JOIN public.users u ON u.id = e.user_id
    WHERE a.application_status IN ('applied', 'viewed')
      AND a.applied_date <= now() - interval '7 days'
      AND j.status = 'active' AND NOT j.hidden_by_plan AND u.status = 'active'
      AND (j.job_type <> 'walk_in' OR j.walkin_end_date IS NULL
        OR j.walkin_end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
    GROUP BY e.user_id
  ), inserted AS (
    INSERT INTO public.notifications(user_id, title, message, notification_type, event_key)
    SELECT user_id, 'Applications awaiting a response',
      CASE WHEN total = 1 THEN 'One candidate has waited at least seven days for your response.'
      ELSE concat(total, ' candidates have waited at least seven days for your response.') END,
      'application_update', concat('application-waiting:', newest)
    FROM waiting
    ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING
    RETURNING id
  )
  SELECT count(*)::integer FROM inserted;
$$;

CREATE FUNCTION public.waiting_application_suggestions(candidate bigint)
RETURNS TABLE(id bigint, job_title varchar, location varchar)
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH target AS (
    SELECT j.id, j.category_id, j.job_type, j.location
    FROM public.applications a JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = candidate AND a.application_status IN ('applied', 'viewed')
      AND a.applied_date <= now() - interval '7 days'
    ORDER BY a.applied_date DESC, a.id DESC LIMIT 1
  )
  SELECT j.id, j.job_title, j.location
  FROM target t JOIN public.jobs j ON (j.category_id = t.category_id OR (j.job_type = t.job_type AND j.location = t.location))
  WHERE j.status = 'active' AND NOT j.hidden_by_plan
    AND (j.job_type <> 'walk_in' OR j.walkin_end_date IS NULL
      OR j.walkin_end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
    AND NOT EXISTS (SELECT 1 FROM public.applications a WHERE a.candidate_id = candidate AND a.job_id = j.id)
  ORDER BY (j.category_id = t.category_id) DESC NULLS LAST,
    (j.location = t.location) DESC, j.created_at DESC, j.id DESC LIMIT 3;
$$;

REVOKE ALL ON FUNCTION public.create_application_waiting_reminders(), public.waiting_application_suggestions(bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_application_waiting_reminders(), public.waiting_application_suggestions(bigint)
  TO service_role;
