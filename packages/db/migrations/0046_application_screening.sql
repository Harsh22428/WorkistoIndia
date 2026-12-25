ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS screening_questions jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS screening_version integer NOT NULL DEFAULT 0;
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS screening_responses jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS screening_version integer;

-- Use the application RPC for screened listings, including when a client talks to Supabase directly.
DROP POLICY IF EXISTS applications_screening_requires_rpc ON public.applications;
CREATE POLICY applications_screening_requires_rpc ON public.applications AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.jobs WHERE jobs.id = applications.job_id AND jobs.screening_questions = '[]'::jsonb));

CREATE OR REPLACE FUNCTION public.version_job_screening_questions()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.screening_version := CASE WHEN NEW.screening_questions = '[]'::jsonb THEN 0 ELSE 1 END;
  ELSIF NEW.screening_questions IS DISTINCT FROM OLD.screening_questions THEN
    NEW.screening_version := OLD.screening_version + 1;
  ELSE
    NEW.screening_version := OLD.screening_version;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_job_screening_version ON public.jobs;
CREATE TRIGGER trg_job_screening_version BEFORE INSERT OR UPDATE OF screening_questions, screening_version ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.version_job_screening_questions();

CREATE OR REPLACE FUNCTION public.apply_to_published_job(
  p_job_id bigint, p_candidate_id bigint, p_screening_version integer, p_answers jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  posting public.jobs%ROWTYPE;
  entry public.applications%ROWTYPE;
  application_cap integer;
  responses jsonb;
BEGIN
  PERFORM 1 FROM public.users WHERE id = p_candidate_id AND role = 'candidate' AND status <> 'suspended' FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'forbidden');
  END IF;
  SELECT * INTO posting FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'job_not_active'); END IF;
  IF EXISTS (SELECT 1 FROM public.applications WHERE job_id = p_job_id AND candidate_id = p_candidate_id) THEN
    RETURN jsonb_build_object('error', 'already_applied');
  END IF;
  IF posting.status <> 'active' OR posting.hidden_by_plan OR
    (posting.job_type = 'walk_in' AND posting.walkin_end_date < (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date) THEN
    RETURN jsonb_build_object('error', 'job_not_active');
  END IF;

  IF (posting.screening_questions <> '[]'::jsonb OR p_screening_version IS NOT NULL)
    AND posting.screening_version IS DISTINCT FROM p_screening_version THEN
    RETURN jsonb_build_object('error', 'screening_changed');
  END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' THEN
    RETURN jsonb_build_object('error', 'screening_invalid');
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_answers) item
    WHERE item->>'question_id' IS NULL OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(posting.screening_questions) question WHERE question->>'id' = item->>'question_id'
    ) OR jsonb_typeof(item->'answer') IS DISTINCT FROM 'string' OR length(btrim(item->>'answer')) NOT BETWEEN 1 AND 500
  ) OR (SELECT count(DISTINCT item->>'question_id') FROM jsonb_array_elements(p_answers) item) <> jsonb_array_length(p_answers) THEN
    RETURN jsonb_build_object('error', 'screening_invalid');
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(posting.screening_questions) question
    WHERE question->>'required' = 'true' AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(p_answers) item WHERE item->>'question_id' = question->>'id'
    )
  ) THEN RETURN jsonb_build_object('error', 'screening_required'); END IF;

  SELECT applications_cap INTO application_cap FROM public.employers WHERE id = posting.employer_id FOR SHARE;
  IF application_cap IS NOT NULL AND (SELECT count(*) FROM public.applications WHERE job_id = p_job_id) >= application_cap THEN
    RETURN jsonb_build_object('error', 'applications_full');
  END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('question_id', question->>'id', 'prompt', question->>'prompt', 'answer', btrim(item->>'answer')) ORDER BY ordinal), '[]'::jsonb)
  INTO responses FROM jsonb_array_elements(posting.screening_questions) WITH ORDINALITY q(question, ordinal)
  JOIN jsonb_array_elements(p_answers) item ON item->>'question_id' = question->>'id';

  INSERT INTO public.applications (job_id, candidate_id, screening_responses, screening_version)
  VALUES (p_job_id, p_candidate_id, responses, p_screening_version)
  ON CONFLICT (job_id, candidate_id) DO NOTHING RETURNING * INTO entry;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'already_applied'); END IF;
  RETURN jsonb_build_object('application', to_jsonb(entry));
END;
$$;

-- Older clients may continue to apply to jobs without screening questions.
CREATE OR REPLACE FUNCTION public.apply_to_published_job(p_job_id bigint, p_candidate_id bigint)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT public.apply_to_published_job(p_job_id, p_candidate_id, NULL, '[]'::jsonb);
$$;
REVOKE EXECUTE ON FUNCTION public.apply_to_published_job(bigint, bigint, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_to_published_job(bigint, bigint, integer, jsonb) TO service_role;
