-- Existing voluntarily closed jobs retain their original meaning.
ALTER TABLE public.jobs ADD COLUMN rejection_reason text CHECK (
  rejection_reason IS NULL OR (status = 'closed' AND length(btrim(rejection_reason)) BETWEEN 1 AND 1000)
);

-- The state transition, quota adjustment and ledger entry commit together.
-- A rejected job keeps its ID and application history when submitted again.
CREATE FUNCTION public.settle_reviewed_job() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  emp public.employers%ROWTYPE;
  plan public.plans%ROWTYPE;
  charge text;
BEGIN
  IF OLD.rejection_reason IS NOT DISTINCT FROM NEW.rejection_reason THEN RETURN NULL; END IF;
  SELECT * INTO STRICT emp FROM public.employers WHERE id = NEW.employer_id FOR UPDATE;
  IF NEW.rejection_reason IS NOT NULL THEN
    IF OLD.status <> 'pending_approval' OR OLD.rejection_reason IS NOT NULL THEN
      RAISE EXCEPTION 'Only pending jobs can be rejected';
    END IF;
    SELECT reason INTO charge FROM public.employer_credit_ledger
    WHERE employer_id = emp.id AND ref_id = NEW.id AND reason IN ('job_post','job_post_quota','job_post_unlimited')
    ORDER BY id DESC LIMIT 1;
    IF charge IN ('job_post','job_post_quota') THEN
      UPDATE public.employers SET job_posts_remaining = coalesce(job_posts_remaining,0) + 1 WHERE id = emp.id;
      INSERT INTO public.employer_credit_ledger(employer_id,delta,reason,ref_id) VALUES(emp.id,0,'job_post_refund_quota',NEW.id);
    END IF;
  ELSE
    IF NEW.status <> 'pending_approval' THEN RAISE EXCEPTION 'Resubmit this job for review'; END IF;
    SELECT * INTO plan FROM public.plans WHERE id = emp.current_plan_id;
    IF emp.current_plan_expiry IS NULL OR emp.current_plan_expiry <= now() THEN RAISE EXCEPTION 'plan_expired'; END IF;
    IF (SELECT count(*) FROM public.jobs WHERE employer_id = emp.id AND status IN ('active','pending_approval')) > coalesce(plan.active_job_limit,1)
      THEN RAISE EXCEPTION 'active_job_limit_reached'; END IF;
    charge := 'job_post_unlimited';
    IF plan.id IS NULL OR plan.job_post_quota IS NOT NULL THEN
      IF coalesce(emp.job_posts_remaining,0) < 1 THEN RAISE EXCEPTION 'no_job_posts_left'; END IF;
      UPDATE public.employers SET job_posts_remaining = job_posts_remaining - 1 WHERE id = emp.id;
      charge := 'job_post_quota';
    END IF;
    INSERT INTO public.employer_credit_ledger(employer_id,delta,reason,ref_id) VALUES(emp.id,0,charge,NEW.id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER settle_reviewed_job AFTER UPDATE OF rejection_reason ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.settle_reviewed_job();
