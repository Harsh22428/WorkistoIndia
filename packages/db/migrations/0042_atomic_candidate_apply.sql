CREATE OR REPLACE FUNCTION public.apply_to_published_job(p_job_id bigint, p_candidate_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  posting public.jobs%ROWTYPE;
  entry public.applications%ROWTYPE;
  application_cap integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = p_candidate_id AND u.role = 'candidate' AND u.status <> 'suspended'
  ) THEN
    RETURN jsonb_build_object('error', 'forbidden');
  END IF;

  -- Serialize the eligibility, capacity, and insert checks for this job.
  SELECT * INTO posting FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'job_not_active');
  END IF;

  IF EXISTS (SELECT 1 FROM public.applications WHERE job_id = p_job_id AND candidate_id = p_candidate_id) THEN
    RETURN jsonb_build_object('error', 'already_applied');
  END IF;

  IF posting.status <> 'active' OR posting.hidden_by_plan OR
    (posting.job_type = 'walk_in' AND posting.walkin_end_date < (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date) THEN
    RETURN jsonb_build_object('error', 'job_not_active');
  END IF;

  SELECT applications_cap INTO application_cap FROM public.employers WHERE id = posting.employer_id FOR SHARE;
  IF application_cap IS NOT NULL AND
    (SELECT count(*) FROM public.applications WHERE job_id = p_job_id) >= application_cap THEN
    RETURN jsonb_build_object('error', 'applications_full');
  END IF;

  INSERT INTO public.applications (job_id, candidate_id)
  VALUES (p_job_id, p_candidate_id)
  ON CONFLICT (job_id, candidate_id) DO NOTHING
  RETURNING * INTO entry;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'already_applied');
  END IF;

  RETURN jsonb_build_object('application', to_jsonb(entry));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.apply_to_published_job(bigint, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_to_published_job(bigint, bigint) TO service_role;
