-- SECURITY: lock down direct anon/authenticated access to every public table.
--
-- The API is the ONLY data path and authenticates with the Supabase SERVICE
-- ROLE, which bypasses RLS entirely. The web frontend uses the anon key solely
-- for auth (sign-in/session), never for direct table reads. Therefore enabling
-- RLS with a deny-all policy on every table is safe for the app and closes a
-- critical hole: without RLS, anyone holding the PUBLIC anon key (it ships in
-- the browser bundle) could read tables directly via PostgREST — e.g. raw
-- Aadhaar numbers in arc_profiles, credit ledgers, leads, payments.
--
-- Idempotent: only touches tables that don't already have RLS enabled, so the
-- existing deny-all tables (users, jobs, otp_codes, ...) are left untouched.

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND NOT rowsecurity
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_deny_all', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated, anon USING (false) WITH CHECK (false)',
      t || '_deny_all', t
    );
  END LOOP;
END $$;
