INSERT INTO public.plans(plan_key, plan_name, price, duration, job_post_quota, unlock_quota,
  active_job_limit, tier, plan_type, payment_type, is_credit_based, is_contact_sales, features)
VALUES ('emp_premium_post_v1', 'Premium Post', 0, 30, NULL, 24, 5, 'premium_post',
  'employer', 'plan_subscription', false, true,
  ARRAY['5 simultaneous job posts','Unlimited applicant details','24 candidate contact unlocks','Valid for 30 days'])
ON CONFLICT (plan_key) DO NOTHING;

-- Pending submissions reserve a slot so later approval always fits.
CREATE FUNCTION public.guard_premium_post_capacity() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  plan_key text;
  plan_expiry timestamptz;
  occupied integer;
BEGIN
  IF NEW.status NOT IN ('active','pending_approval') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.employer_id = OLD.employer_id AND OLD.status IN ('active','pending_approval') THEN RETURN NEW; END IF;
  END IF;
  SELECT p.plan_key, e.current_plan_expiry INTO plan_key, plan_expiry
  FROM public.employers e LEFT JOIN public.plans p ON p.id = e.current_plan_id
  WHERE e.id = NEW.employer_id FOR UPDATE OF e;
  IF plan_key IS DISTINCT FROM 'emp_premium_post_v1' THEN RETURN NEW; END IF;
  IF plan_expiry IS NULL OR plan_expiry <= now() THEN RAISE EXCEPTION 'plan_expired' USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO occupied FROM public.jobs
  WHERE employer_id = NEW.employer_id AND status IN ('active','pending_approval') AND id <> NEW.id;
  IF occupied >= 5 THEN RAISE EXCEPTION 'active_job_limit_reached' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_premium_post_capacity BEFORE INSERT OR UPDATE OF status, employer_id ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.guard_premium_post_capacity();

CREATE FUNCTION public.redeem_premium_post(p_employer bigint)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  premium public.plans%ROWTYPE;
  balance integer;
BEGIN
  SELECT * INTO STRICT premium FROM public.plans WHERE plan_key = 'emp_premium_post_v1' AND active;
  UPDATE public.employers SET referral_credits = referral_credits - 30,
    current_plan_id = premium.id, current_plan_expiry = now() + interval '30 days',
    unlocks_remaining = coalesce(unlocks_remaining,0) + premium.unlock_quota, applications_cap = NULL
  WHERE id = p_employer AND referral_credits >= 30
    AND (current_plan_id IS DISTINCT FROM premium.id OR current_plan_expiry <= now())
  RETURNING referral_credits INTO balance;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.referral_redemptions(employer_id,plan_id,credits_spent) VALUES (p_employer,premium.id,30);
  UPDATE public.jobs SET hidden_by_plan=false WHERE employer_id=p_employer AND hidden_by_plan;
  RETURN balance;
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_premium_post(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_premium_post(bigint) TO service_role;
