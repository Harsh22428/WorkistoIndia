CREATE TABLE IF NOT EXISTS public.mitra_enrollments (
  id uuid PRIMARY KEY,
  candidate_id bigint UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  referral_key text UNIQUE GENERATED ALWAYS AS (substring(replace(id::text, '-', '') for 24)) STORED,
  email_key text UNIQUE,
  mobile_key text UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'verified', 'changes_requested')),
  required_proofs text[] NOT NULL CHECK (cardinality(required_proofs) BETWEEN 1 AND 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by bigint REFERENCES public.users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.mitra_documents (
  enrollment_id uuid NOT NULL REFERENCES public.mitra_enrollments(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('identity', 'address', 'student')),
  object_path text UNIQUE NOT NULL,
  PRIMARY KEY (enrollment_id, kind)
);

CREATE TABLE IF NOT EXISTS public.mitra_referrals (
  id uuid PRIMARY KEY,
  enrollment_id uuid NOT NULL REFERENCES public.mitra_enrollments(id),
  referred_user_id bigint UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('candidate','employer')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mitra_referrals_member ON public.mitra_referrals(enrollment_id, created_at DESC, id);

CREATE TABLE IF NOT EXISTS public.mitra_awards (
  id uuid PRIMARY KEY,
  referral_id uuid NOT NULL REFERENCES public.mitra_referrals(id),
  payment_id bigint REFERENCES public.payments(id) ON DELETE SET NULL,
  placement_id bigint UNIQUE REFERENCES public.applications(id) ON DELETE SET NULL,
  employer_first_order boolean NOT NULL DEFAULT false,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL DEFAULT 'verified' CHECK (status IN ('pending','verified','payable','paid','on_hold','cancelled')),
  rate_card_version text NOT NULL,
  rate_card_date date NOT NULL,
  payout_reference text,
  reviewed_by bigint REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'paid' OR payout_reference IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mitra_first_order_award ON public.mitra_awards(referral_id) WHERE employer_first_order;
CREATE INDEX IF NOT EXISTS idx_mitra_awards_referral ON public.mitra_awards(referral_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mitra_award_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  award_id uuid NOT NULL REFERENCES public.mitra_awards(id) ON DELETE CASCADE,
  previous_status text,
  status text NOT NULL,
  operator_id bigint REFERENCES public.users(id) ON DELETE SET NULL,
  payout_reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mitra_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mitra_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mitra_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mitra_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mitra_award_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mitra_enrollments, public.mitra_documents, public.mitra_referrals, public.mitra_awards, public.mitra_award_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.mitra_enrollments, public.mitra_documents, public.mitra_awards, public.mitra_referrals TO service_role;
GRANT DELETE ON public.mitra_documents TO service_role;
GRANT SELECT, INSERT ON public.mitra_award_events TO service_role;
GRANT USAGE ON SEQUENCE public.mitra_award_events_id_seq TO service_role;
CREATE OR REPLACE FUNCTION public.audit_mitra_award() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.mitra_award_events(award_id,status,operator_id) VALUES (NEW.id,NEW.status,NEW.reviewed_by);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.mitra_award_events(award_id,previous_status,status,operator_id,payout_reference)
      VALUES (NEW.id,OLD.status,NEW.status,NEW.reviewed_by,NEW.payout_reference);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_mitra_award ON public.mitra_awards;
CREATE TRIGGER trg_audit_mitra_award AFTER INSERT OR UPDATE OF status ON public.mitra_awards FOR EACH ROW EXECUTE FUNCTION public.audit_mitra_award();

CREATE OR REPLACE FUNCTION public.save_mitra_document(p_enrollment uuid, p_candidate bigint, p_kind text, p_path text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  enrollment public.mitra_enrollments%ROWTYPE;
  previous text;
BEGIN
  PERFORM 1 FROM public.users WHERE id = p_candidate AND status <> 'suspended' FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'mitra_document_unavailable'); END IF;
  SELECT * INTO enrollment FROM public.mitra_enrollments WHERE id = p_enrollment AND candidate_id = p_candidate FOR UPDATE;
  IF NOT FOUND OR enrollment.status NOT IN ('draft','changes_requested') OR NOT p_kind = ANY(enrollment.required_proofs) THEN
    RETURN jsonb_build_object('error', 'mitra_document_unavailable');
  END IF;
  SELECT object_path INTO previous FROM public.mitra_documents WHERE enrollment_id = p_enrollment AND kind = p_kind;
  INSERT INTO public.mitra_documents (enrollment_id, kind, object_path) VALUES (p_enrollment, p_kind, p_path)
    ON CONFLICT (enrollment_id, kind) DO UPDATE SET object_path = EXCLUDED.object_path;
  RETURN jsonb_build_object('previous', previous);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_mitra_enrollment(p_enrollment uuid, p_candidate bigint)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE enrollment public.mitra_enrollments%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.users WHERE id = p_candidate AND status <> 'suspended' FOR SHARE;
  IF NOT FOUND THEN RETURN 'mitra_enrollment_unavailable'; END IF;
  SELECT * INTO enrollment FROM public.mitra_enrollments WHERE id = p_enrollment AND candidate_id = p_candidate FOR UPDATE;
  IF NOT FOUND THEN RETURN 'mitra_enrollment_unavailable'; END IF;
  IF enrollment.status IN ('submitted','verified') THEN RETURN enrollment.status; END IF;
  IF EXISTS (SELECT 1 FROM unnest(enrollment.required_proofs) AS proof(kind)
      WHERE NOT EXISTS (SELECT 1 FROM public.mitra_documents d WHERE d.enrollment_id = p_enrollment AND d.kind = proof.kind)) THEN
    RETURN 'mitra_documents_required';
  END IF;
  UPDATE public.mitra_enrollments SET status = 'submitted', reviewed_by = NULL, reviewed_at = NULL WHERE id = p_enrollment;
  RETURN 'submitted';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_mitra_document(uuid, bigint, text, text), public.submit_mitra_enrollment(uuid, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_mitra_document(uuid, bigint, text, text), public.submit_mitra_enrollment(uuid, bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.mitra_earnings_totals(p_enrollment uuid)
RETURNS TABLE (status text, amount_paise bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT a.status, sum(a.amount_paise) FROM public.mitra_awards a JOIN public.mitra_referrals r ON r.id = a.referral_id
    WHERE r.enrollment_id = p_enrollment GROUP BY a.status;
$$;
REVOKE EXECUTE ON FUNCTION public.mitra_earnings_totals(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mitra_earnings_totals(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.verify_mitra_award(
  p_id uuid, p_referral uuid, p_payment bigint, p_placement bigint, p_salary_paise integer,
  p_rate_card text, p_rate_date date, p_operator bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  referral public.mitra_referrals%ROWTYPE;
  payment public.payments%ROWTYPE;
  award public.mitra_awards%ROWTYPE;
  service text;
  net integer;
  amount integer;
BEGIN
  SELECT * INTO referral FROM public.mitra_referrals WHERE id = p_referral;
  IF NOT FOUND OR p_rate_date > (now() AT TIME ZONE 'Asia/Kolkata')::date THEN RETURN jsonb_build_object('error', 'mitra_award_unavailable'); END IF;
  PERFORM 1 FROM public.mitra_enrollments WHERE id = referral.enrollment_id AND status = 'verified' AND candidate_id IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'mitra_approval_required'); END IF;
  SELECT * INTO payment FROM public.payments WHERE id = p_payment AND payment_status = 'success' AND currency = 'INR' FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'qualifying_payment_required'); END IF;
  service := payment.meta->>'mitra_service';
  IF service IS NULL OR service NOT IN ('assisted','bulk') OR COALESCE(payment.meta->>'mitra_invoice_reference','') = ''
    OR COALESCE(payment.meta->>'mitra_net_paise','') !~ '^[1-9][0-9]{0,8}$' THEN
    RETURN jsonb_build_object('error', 'qualifying_payment_required');
  END IF;
  net := (payment.meta->>'mitra_net_paise')::integer;
  IF net > payment.amount * 100 THEN RETURN jsonb_build_object('error', 'qualifying_payment_required'); END IF;

  IF referral.kind = 'employer' THEN
    IF payment.user_id IS DISTINCT FROM referral.referred_user_id OR p_placement IS NOT NULL OR EXISTS (
      SELECT 1 FROM public.payments earlier WHERE earlier.user_id = payment.user_id AND earlier.payment_status = 'success'
      AND earlier.meta->>'mitra_service' IN ('assisted','bulk') AND (earlier.created_at, earlier.id) < (payment.created_at, payment.id)
    ) THEN RETURN jsonb_build_object('error', 'first_order_required'); END IF;
    amount := round(net * 0.15)::integer;
  ELSE
    IF p_salary_paise IS NULL OR p_salary_paise <= 0 OR NOT EXISTS (
      SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id JOIN public.employers e ON e.id = j.employer_id
      WHERE a.id = p_placement AND a.application_status = 'hired' AND a.candidate_id = referral.referred_user_id AND e.user_id = payment.user_id
    ) THEN RETURN jsonb_build_object('error', 'confirmed_placement_required'); END IF;
    amount := CASE WHEN service = 'assisted' THEN CASE WHEN p_salary_paise <= 1800000 THEN 25000 WHEN p_salary_paise <= 2800000 THEN 50000 ELSE 100000 END
      ELSE CASE WHEN p_salary_paise <= 1500000 THEN 15000 WHEN p_salary_paise <= 2500000 THEN 30000 ELSE 50000 END END;
  END IF;
  IF amount <= 0 THEN RETURN jsonb_build_object('error', 'qualifying_payment_required'); END IF;

  INSERT INTO public.mitra_awards (id, referral_id, payment_id, placement_id, employer_first_order, amount_paise, rate_card_version, rate_card_date, reviewed_by)
    VALUES (p_id, p_referral, p_payment, p_placement, referral.kind = 'employer', amount, p_rate_card, p_rate_date, p_operator)
    ON CONFLICT DO NOTHING RETURNING * INTO award;
  IF NOT FOUND THEN
    SELECT * INTO award FROM public.mitra_awards WHERE referral_id = p_referral AND payment_id = p_payment
      AND placement_id IS NOT DISTINCT FROM p_placement AND amount_paise = amount;
    IF NOT FOUND THEN RETURN jsonb_build_object('error', 'mitra_award_conflict'); END IF;
  END IF;
  RETURN jsonb_build_object('id', award.id, 'amount_paise', award.amount_paise, 'status', award.status);
END;
$$;

CREATE OR REPLACE FUNCTION public.move_mitra_award(p_award uuid, p_status text, p_minimum integer, p_payout text, p_operator bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  enrollment uuid;
  current_status text;
BEGIN
  SELECT r.enrollment_id INTO enrollment FROM public.mitra_awards a JOIN public.mitra_referrals r ON r.id = a.referral_id WHERE a.id = p_award;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','mitra_award_unavailable'); END IF;
  PERFORM 1 FROM public.mitra_enrollments WHERE id = enrollment AND status = 'verified' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','mitra_approval_required'); END IF;
  SELECT status INTO current_status FROM public.mitra_awards WHERE id = p_award FOR UPDATE;
  IF current_status = p_status THEN
    IF p_status = 'paid' AND NOT EXISTS (SELECT 1 FROM public.mitra_awards WHERE id = p_award AND payout_reference = p_payout) THEN
      RETURN jsonb_build_object('error','mitra_award_conflict');
    END IF;
    RETURN jsonb_build_object('ok',true);
  END IF;
  IF current_status IN ('paid','cancelled') OR p_status NOT IN ('verified','on_hold','cancelled','payable','paid') THEN
    RETURN jsonb_build_object('error','mitra_award_transition_invalid');
  END IF;
  IF p_status = 'paid' THEN
    IF current_status <> 'payable' OR p_payout IS NULL THEN RETURN jsonb_build_object('error','mitra_payout_reference_required'); END IF;
    IF p_minimum <= 0 OR (
      SELECT COALESCE(sum(a.amount_paise), 0) FROM public.mitra_awards a JOIN public.mitra_referrals r ON r.id = a.referral_id
        WHERE r.enrollment_id = enrollment AND a.status = 'payable'
    ) < p_minimum THEN RETURN jsonb_build_object('error','mitra_minimum_not_met'); END IF;
    UPDATE public.mitra_awards a SET status = 'paid', payout_reference = p_payout, reviewed_by = p_operator
      FROM public.mitra_referrals r WHERE r.id = a.referral_id AND r.enrollment_id = enrollment AND a.status = 'payable';
    RETURN jsonb_build_object('ok',true);
  END IF;
  IF p_status = 'payable' AND (current_status <> 'verified' OR p_minimum <= 0 OR (
    SELECT COALESCE(sum(a.amount_paise), 0) FROM public.mitra_awards a JOIN public.mitra_referrals r ON r.id = a.referral_id
    WHERE r.enrollment_id = enrollment AND a.status IN ('verified','payable')
  ) < p_minimum) THEN RETURN jsonb_build_object('error','mitra_minimum_not_met'); END IF;
  UPDATE public.mitra_awards SET status = p_status, payout_reference = CASE WHEN p_status = 'paid' THEN p_payout ELSE NULL END,
    reviewed_by = p_operator WHERE id = p_award;
  RETURN jsonb_build_object('ok',true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.verify_mitra_award(uuid, uuid, bigint, bigint, integer, text, date, bigint), public.move_mitra_award(uuid, text, integer, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_mitra_award(uuid, uuid, bigint, bigint, integer, text, date, bigint), public.move_mitra_award(uuid, text, integer, text, bigint) TO service_role;
