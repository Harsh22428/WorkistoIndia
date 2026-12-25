ALTER TABLE public.users ADD COLUMN followup_push boolean NOT NULL DEFAULT true,
  ADD COLUMN followup_quiet boolean NOT NULL DEFAULT false,
  ADD COLUMN followup_whatsapp boolean NOT NULL DEFAULT false;
ALTER TABLE public.notifications ADD COLUMN followup_due_at timestamptz,
  ADD COLUMN followup_claimed_at timestamptz;
CREATE INDEX notification_followup_due ON public.notifications(followup_due_at)
  WHERE status='unread' AND followup_claimed_at IS NULL;

CREATE FUNCTION public.claim_notification_followups()
RETURNS TABLE(notification_id bigint, recipient_id bigint, locale text, critical boolean, whatsapp text)
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
  WITH due AS (
    SELECT n.id, u.locale::text AS lang,
      n.notification_type='interview' OR n.event_key LIKE 'application:%:hired:%' AS urgent,
      CASE WHEN u.followup_whatsapp AND u.mobile_verified THEN u.mobile::text END AS phone
    FROM public.notifications n JOIN public.users u ON u.id=n.user_id
    WHERE n.followup_due_at <= now() AND n.followup_claimed_at IS NULL AND n.status='unread'
      AND u.role='candidate' AND u.status='active' AND u.followup_push
      AND (NOT u.followup_quiet OR extract(hour FROM now() AT TIME ZONE 'Asia/Kolkata') BETWEEN 8 AND 21)
      AND NOT EXISTS (SELECT 1 FROM public.notifications newer WHERE newer.user_id=n.user_id
        AND newer.event_key LIKE 'application:%' AND newer.meta->>'application_id'=n.meta->>'application_id' AND newer.id>n.id)
      AND (n.notification_type<>'interview' OR EXISTS (
        SELECT 1 FROM public.interviews i JOIN public.applications a ON a.id=i.application_id
        JOIN public.jobs j ON j.id=a.job_id WHERE i.id::text=n.meta->>'interview_id'
          AND i.candidate_id=n.user_id AND i.scheduled_at>now() AND i.attendance IS DISTINCT FROM 'not_coming'
          AND a.application_status='shortlisted' AND j.status='active'))
    ORDER BY n.followup_due_at,n.id LIMIT 100 FOR UPDATE OF n SKIP LOCKED
  ), claimed AS (
    UPDATE public.notifications n SET followup_claimed_at=now() FROM due WHERE n.id=due.id
    RETURNING n.id,n.user_id,due.lang,due.urgent,due.phone
  ) SELECT * FROM claimed;
$$;
REVOKE ALL ON FUNCTION public.claim_notification_followups() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notification_followups() TO service_role;
