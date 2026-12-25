CREATE TABLE public.job_candidate_views (
  job_id bigint NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  candidate_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  PRIMARY KEY (job_id, candidate_id)
);

ALTER TABLE public.job_candidate_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_candidate_views FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.job_candidate_views TO service_role;

CREATE FUNCTION public.record_candidate_job_view(p_job bigint, p_candidate bigint)
RETURNS void LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.job_candidate_views(job_id, candidate_id)
  SELECT j.id, u.id FROM public.jobs j CROSS JOIN public.users u
  WHERE j.id = p_job AND u.id = p_candidate AND u.role = 'candidate' AND u.status = 'active'
    AND j.status = 'active' AND NOT j.hidden_by_plan
    AND (j.job_type <> 'walk_in' OR j.walkin_end_date IS NULL
      OR j.walkin_end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
  ON CONFLICT DO NOTHING;
$$;

REVOKE ALL ON FUNCTION public.record_candidate_job_view(bigint,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_candidate_job_view(bigint,bigint) TO service_role;
