-- WhatsApp bot: session state machine, leads capture, and alert subscriptions.

CREATE TABLE IF NOT EXISTS public.whatsapp_sessions (
  id         BIGSERIAL PRIMARY KEY,
  phone      TEXT NOT NULL,
  state      TEXT NOT NULL DEFAULT 'idle',  -- idle | await_city | await_action | await_apply_name
  context    JSONB DEFAULT '{}',            -- {city, job_ids, selected_job_id, mode}
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_sessions_phone_idx ON public.whatsapp_sessions(phone);

-- Anonymous/unregistered applicants who applied via WhatsApp bot
CREATE TABLE IF NOT EXISTS public.whatsapp_leads (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT,
  phone      TEXT NOT NULL,
  job_id     BIGINT REFERENCES public.jobs(id) ON DELETE SET NULL,
  city       TEXT,
  source     TEXT NOT NULL DEFAULT 'whatsapp_bot',
  user_id    BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_leads_job_id_idx ON public.whatsapp_leads(job_id);
CREATE INDEX IF NOT EXISTS whatsapp_leads_phone_idx  ON public.whatsapp_leads(phone);

-- Daily job alert opt-in per phone+city
CREATE TABLE IF NOT EXISTS public.whatsapp_alert_subscriptions (
  id         BIGSERIAL PRIMARY KEY,
  phone      TEXT NOT NULL,
  city       TEXT NOT NULL,
  active     BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_alert_subs_phone_idx ON public.whatsapp_alert_subscriptions(phone);
