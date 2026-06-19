-- ============================================================
-- Feature: Walk-in Job Type
-- Adds walk-in specific columns to jobs table and notification type.
-- ============================================================

-- Walk-in fields (all nullable — only populated when job_type = 'walk_in')
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS walkin_start_date   DATE,
  ADD COLUMN IF NOT EXISTS walkin_end_date     DATE,
  ADD COLUMN IF NOT EXISTS walkin_start_time   TIME,
  ADD COLUMN IF NOT EXISTS walkin_end_time     TIME,
  ADD COLUMN IF NOT EXISTS walkin_venue        TEXT,
  ADD COLUMN IF NOT EXISTS walkin_contact_name  TEXT,
  ADD COLUMN IF NOT EXISTS walkin_contact_phone TEXT;

-- Index to quickly surface upcoming walk-ins sorted by start date.
-- 'walk_in' is added to the job_type enum in 0011_walkin_enums.sql, which is
-- committed before this migration runs.
CREATE INDEX IF NOT EXISTS jobs_walkin_date_idx ON public.jobs(walkin_start_date)
  WHERE job_type = 'walk_in' AND status = 'active';

-- Seed walkin_alert notification template (bilingual).
-- The 'walkin_alert' notification_type value is added in 0011_walkin_enums.sql.
INSERT INTO public.notification_templates
  (key, type, title_en, title_hi, body_en, body_hi, channels)
VALUES (
  'walkin_alert',
  'walkin_alert',
  'Walk-in Drive: {{job_title}} at {{company}}',
  'वॉक-इन ड्राइव: {{company}} में {{job_title}}',
  '🚶 Walk-in interview for {{job_title}} at {{company}}, {{location}}. Show up on {{date}} between {{time}}. Venue: {{venue}}',
  '🚶 {{company}} में {{job_title}} के लिए वॉक-इन इंटरव्यू। {{date}} को {{time}} बजे आएं। स्थान: {{venue}}',
  '{whatsapp,push}'
)
ON CONFLICT (key) DO NOTHING;
