CREATE TABLE IF NOT EXISTS public.candidate_mitra_handoffs (
  code_digest text PRIMARY KEY,
  candidate_id bigint NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_candidate_mitra_handoffs_candidate ON public.candidate_mitra_handoffs(candidate_id, expires_at);
ALTER TABLE public.candidate_mitra_handoffs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.candidate_mitra_handoffs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.candidate_mitra_handoffs TO service_role;
