-- ============================================================
-- Superadmin activity tracking — append-only, tamper-evident, partitioned.
--
-- Captures one row per meaningful action by every actor (candidate,
-- employer, partner/ARC, admin). Powers the /superadmin forensic console:
-- timeline, per-actor trace, ARC oversight, anomaly engine.
--
-- DESIGN (locked by /plan-ceo-review + /plan-eng-review):
--  * RANGE-partitioned by month on created_at. Retention = DROP PARTITION
--    (DDL, never a row DELETE), so the append-only trigger is never bypassed.
--  * BEFORE UPDATE/DELETE/TRUNCATE triggers RAISE — fires even for the
--    Supabase service-role key (unlike RLS/grants, which service-role bypasses).
--    This is the real tamper-evidence; the daily digest (activity_digest)
--    detects any history that was altered out-of-band.
--  * actor_id is NOT a foreign key on purpose: admin "delete user" hard-deletes
--    the users row, but the forensic trail must survive. The trace UI
--    left-joins users and shows "removed user #id" when there is no match.
--  * Composite indexes live on the parent and auto-propagate to every
--    partition (existing + future).
--
--           INSERT ──▶ activity_log (parent, routes by created_at)
--                         │
--          ┌──────────────┼───────────────┐
--   activity_log_2026_05  ...  activity_log_2026_07   (monthly partitions)
--                         │
--   UPDATE/DELETE/TRUNCATE ─▶ RAISE EXCEPTION (append-only)
--   retention ───────────▶ DROP TABLE activity_log_YYYY_MM (DDL, allowed)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.activity_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY,
  actor_id    BIGINT,                       -- NO FK: keep trail after user delete
  actor_role  VARCHAR(32),                  -- candidate|employer|registration_partner|bd_partner|admin
  action      VARCHAR(128) NOT NULL,        -- e.g. http.POST, commission.earned, superadmin.view
  target_type VARCHAR(64),
  target_id   BIGINT,
  method      VARCHAR(8),
  route       TEXT,                          -- route pattern, e.g. /employer/applications/:id/action
  status_code INT,
  ip          INET,                          -- real client IP (requires app.set('trust proxy'))
  latency_ms  INT,
  meta        JSONB,                          -- allowlisted fields + req.params only (no raw body)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, created_at)               -- partition key must be in the PK
) PARTITION BY RANGE (created_at);

-- Composite indexes on the parent → auto-applied to all partitions.
-- Serve: per-actor trace/timeline (actor_id + time range) and action filter.
CREATE INDEX IF NOT EXISTS idx_activity_log_actor_time
  ON public.activity_log (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_action_time
  ON public.activity_log (action, created_at DESC);

-- ---------- Append-only enforcement ----------
CREATE OR REPLACE FUNCTION public.activity_log_no_mutate()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'activity_log is append-only (% blocked)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_activity_log_no_update_delete ON public.activity_log;
CREATE TRIGGER trg_activity_log_no_update_delete
  BEFORE UPDATE OR DELETE ON public.activity_log
  FOR EACH ROW EXECUTE FUNCTION public.activity_log_no_mutate();

DROP TRIGGER IF EXISTS trg_activity_log_no_truncate ON public.activity_log;
CREATE TRIGGER trg_activity_log_no_truncate
  BEFORE TRUNCATE ON public.activity_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.activity_log_no_mutate();

-- ---------- Partition management ----------
-- Idempotently create the monthly partition covering the given date.
-- Called by the migration (seed range) and the monthly cron (T8).
CREATE OR REPLACE FUNCTION public.ensure_activity_partition(d DATE)
RETURNS VOID AS $$
DECLARE
  start_d DATE := date_trunc('month', d)::date;
  end_d   DATE := (date_trunc('month', d) + INTERVAL '1 month')::date;
  part    TEXT := format('activity_log_%s', to_char(start_d, 'YYYY_MM'));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = part) THEN
    EXECUTE format(
      'CREATE TABLE public.%I PARTITION OF public.activity_log FOR VALUES FROM (%L) TO (%L)',
      part, start_d, end_d
    );
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Drop a month's partition (retention; DDL, append-only trigger not involved).
-- Caller is responsible for exporting to cold storage first (T10).
CREATE OR REPLACE FUNCTION public.drop_activity_partition(month_start DATE)
RETURNS VOID AS $$
DECLARE
  part TEXT := format('activity_log_%s', to_char(date_trunc('month', month_start), 'YYYY_MM'));
BEGIN
  EXECUTE format('DROP TABLE IF EXISTS public.%I', part);
END;
$$ LANGUAGE plpgsql;

-- Seed partitions: previous month (late-arriving rows), current, and next two.
DO $$
DECLARE
  m INT;
BEGIN
  FOR m IN -1..2 LOOP
    PERFORM public.ensure_activity_partition((date_trunc('month', NOW()) + (m || ' month')::interval)::date);
  END LOOP;
END $$;

-- ---------- Daily integrity digest ----------
-- One hash over each day's rows. The digest-verify endpoint recomputes and
-- compares; a mismatch means history was altered out-of-band.
CREATE TABLE IF NOT EXISTS public.activity_digest (
  day         DATE PRIMARY KEY,
  row_count   BIGINT NOT NULL,
  digest      TEXT NOT NULL,                  -- sha256 hex over ordered rows
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Anomaly review (E1 "mark not fraud") ----------
-- Records a superadmin's verdict on a partner's anomaly flags so resolved
-- partners stop re-flagging on every load.
CREATE TABLE IF NOT EXISTS public.superadmin_anomaly_review (
  partner_id   BIGINT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  verdict      TEXT NOT NULL CHECK (verdict IN ('cleared', 'flagged')),
  reviewed_by  BIGINT REFERENCES public.users(id),
  note         TEXT,
  reviewed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
