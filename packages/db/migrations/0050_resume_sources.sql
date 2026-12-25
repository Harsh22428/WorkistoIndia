ALTER TABLE public.resumes ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'upload';
UPDATE public.resumes SET source = 'generated', resume_score = 0
  WHERE source = 'upload' AND resume_file ~ '^[0-9]+/generated_(simple|modern|corporate|ats)_[0-9]+\.pdf$';
ALTER TABLE public.resumes DROP CONSTRAINT IF EXISTS resumes_source_check;
ALTER TABLE public.resumes ADD CONSTRAINT resumes_source_check CHECK (source IN ('upload', 'generated'));
CREATE INDEX IF NOT EXISTS idx_resumes_user_source_latest ON public.resumes(user_id, source, created_at DESC, id DESC);
