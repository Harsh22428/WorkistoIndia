-- ============================================================
-- 0002 — Device tokens (Firebase) + event-driven triggers
-- ============================================================

-- ---------- DEVICE TOKENS ----------
CREATE TABLE IF NOT EXISTS public.device_tokens (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token         TEXT NOT NULL UNIQUE,
  platform      TEXT NOT NULL DEFAULT 'web' CHECK (platform IN ('web','android','ios')),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON public.device_tokens(user_id);

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY device_tokens_self_read ON public.device_tokens
    FOR SELECT USING (user_id = public.current_user_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY device_tokens_self_write ON public.device_tokens
    FOR ALL USING (user_id = public.current_user_id()) WITH CHECK (user_id = public.current_user_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- INTERNAL WEBHOOK HELPERS ----------
-- pg_net gives us async HTTP POST from triggers (Supabase has it enabled by default).
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Configure via: ALTER DATABASE postgres SET app.internal_api_url = 'https://api.example.com';
--              ALTER DATABASE postgres SET app.internal_webhook_secret = '...';

CREATE OR REPLACE FUNCTION public._post_internal(endpoint TEXT, payload JSONB)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  base_url TEXT;
  secret   TEXT;
  sig      TEXT;
  body     TEXT;
BEGIN
  base_url := current_setting('app.internal_api_url', true);
  secret   := current_setting('app.internal_webhook_secret', true);
  IF base_url IS NULL OR secret IS NULL THEN RETURN; END IF;
  body := payload::text;
  sig  := encode(hmac(body::bytea, secret::bytea, 'sha256'), 'hex');
  PERFORM net.http_post(
    url := base_url || endpoint,
    body := body::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-signature', sig
    )
  );
EXCEPTION WHEN OTHERS THEN
  -- Don't block the originating write if the webhook fails.
  RAISE WARNING 'internal webhook failed: %', SQLERRM;
END;
$$;

-- ---------- 8.3 boost_upsell — fires on profile_views INSERT ----------
CREATE OR REPLACE FUNCTION public._on_profile_view()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM public._post_internal(
    '/api/internal/boost-upsell',
    jsonb_build_object(
      'candidate_id', NEW.candidate_id,
      'viewer_id', NEW.viewer_id
    )
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_view_upsell ON public.profile_views;
CREATE TRIGGER trg_profile_view_upsell
  AFTER INSERT ON public.profile_views
  FOR EACH ROW EXECUTE FUNCTION public._on_profile_view();

-- ---------- 8.5 application_status_hook — fires on status change ----------
CREATE OR REPLACE FUNCTION public._on_application_status_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.application_status IS DISTINCT FROM OLD.application_status THEN
    PERFORM public._post_internal(
      '/api/internal/application-status',
      jsonb_build_object(
        'application_id', NEW.id,
        'new_status', NEW.application_status::text
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_application_status_change ON public.applications;
CREATE TRIGGER trg_application_status_change
  AFTER UPDATE OF application_status ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public._on_application_status_change();
