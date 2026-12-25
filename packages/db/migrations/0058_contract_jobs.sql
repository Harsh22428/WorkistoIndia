ALTER TYPE public.salary_period ADD VALUE IF NOT EXISTS 'daily';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS contract_terms jsonb;

-- Keep historic contracts readable. New contracts and employer changes to their
-- terms enter the existing admin approval queue in the same write transaction.
CREATE OR REPLACE FUNCTION public.review_contract_job() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.job_type <> 'contract' THEN
    NEW.contract_terms := NULL;
    IF NEW.salary_period::text = 'daily' THEN RAISE EXCEPTION 'Daily pay requires a contract job'; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF ROW(NEW.job_type, NEW.contract_terms, NEW.salary_min, NEW.salary_max, NEW.salary_period)
       IS NOT DISTINCT FROM ROW(OLD.job_type, OLD.contract_terms, OLD.salary_min, OLD.salary_max, OLD.salary_period)
    THEN RETURN NEW; END IF;
  END IF;
  IF NEW.contract_terms IS NULL OR NEW.salary_period::text NOT IN ('daily', 'monthly')
      OR NEW.salary_min IS NULL OR NEW.salary_min <= 0 OR NEW.salary_max IS NULL OR NEW.salary_max < NEW.salary_min
  THEN RAISE EXCEPTION 'Complete the contract terms and daily or monthly salary range'; END IF;
  NEW.status := 'pending_approval';
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS review_contract_job ON public.jobs;
CREATE TRIGGER review_contract_job BEFORE INSERT OR UPDATE OF job_type, contract_terms, salary_min, salary_max, salary_period
ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.review_contract_job();
