CREATE TABLE public.person_profiles (
  public_id text PRIMARY KEY,
  owner_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('candidate','employer','mitra')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id,kind)
);
ALTER TABLE public.person_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.person_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.person_profiles TO service_role;

CREATE FUNCTION public.ensure_person_profiles(p_auth uuid, p_add text DEFAULT NULL)
RETURNS TABLE(public_id text, kind text, is_primary boolean)
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE
  account public.users%ROWTYPE;
  scope text;
BEGIN
  SELECT * INTO account FROM public.users WHERE auth_id=p_auth AND role IN ('candidate','employer')
    AND status='active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'account_unavailable'; END IF;
  IF p_add IS NOT NULL THEN
    IF p_add NOT IN ('candidate','employer') THEN RAISE EXCEPTION 'invalid_profile_kind'; END IF;
    IF account.mobile IS NULL OR account.mobile_verified IS NOT TRUE THEN RAISE EXCEPTION 'verified_mobile_required'; END IF;
  END IF;

  FOR scope IN SELECT DISTINCT t FROM unnest(ARRAY[account.role::text,p_add,
      CASE WHEN EXISTS(SELECT 1 FROM public.mitra_enrollments m WHERE m.candidate_id=account.id AND m.status='verified') THEN 'mitra' END]) t
      WHERE t IS NOT NULL LOOP
    INSERT INTO public.person_profiles(public_id, owner_id, kind)
      VALUES ((CASE scope WHEN 'candidate' THEN 'C-' WHEN 'employer' THEN 'E-' ELSE 'JM-' END)||
        replace(gen_random_uuid()::text,'-',''), account.id, scope)
      ON CONFLICT ON CONSTRAINT person_profiles_owner_id_kind_key DO NOTHING;
  END LOOP;
  RETURN QUERY SELECT p.public_id,p.kind,p.kind=account.role::text FROM public.person_profiles p WHERE p.owner_id=account.id
    AND (p.kind <> 'mitra' OR EXISTS (SELECT 1 FROM public.mitra_enrollments m WHERE m.candidate_id=account.id AND m.status='verified'))
    ORDER BY (p.kind=account.role::text) DESC,p.created_at,p.kind;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_person_profiles(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_person_profiles(uuid,text) TO service_role;
