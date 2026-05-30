-- Payment activation tracking for idempotency + retry visibility.
-- After a Razorpay payment succeeds we record one row per payment so that
--   (a) duplicate /verify or webhook calls don't double-apply the side effect,
--   (b) failed activations leave a paper trail an admin can replay.

CREATE TABLE IF NOT EXISTS public.payment_activations (
  payment_id BIGINT PRIMARY KEY REFERENCES public.payments(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'success', 'failed')),
  attempt_count INT NOT NULL DEFAULT 0,
  last_error TEXT,
  first_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  succeeded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payment_activations_status
  ON public.payment_activations(status)
  WHERE status <> 'success';
