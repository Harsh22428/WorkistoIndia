-- ============================================================
-- 0031_qr_payments.sql
-- Manual QR-code/UPI payment mode while gateway API keys are unavailable.
-- Adds a gateway discriminator to payments and a child table for QR state.
-- ============================================================

-- Distinguish Razorpay rows from QR rows in the existing payments table.
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS gateway TEXT NOT NULL DEFAULT 'razorpay'
  CHECK (gateway IN ('razorpay', 'qr_code'));

CREATE INDEX IF NOT EXISTS idx_payments_gateway ON public.payments(gateway);

-- QR-specific state for each payment. Kept in a child table so the generic
-- payments record stays clean and Razorpay can be re-enabled instantly.
CREATE TABLE IF NOT EXISTS public.qr_payment_details (
  id                 BIGSERIAL PRIMARY KEY,
  payment_id         BIGINT NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE CASCADE,
  upi_id             TEXT NOT NULL,
  expiry_at          TIMESTAMPTZ NOT NULL,
  utr_submitted      TEXT,
  screenshot_path    TEXT,
  submitted_at       TIMESTAMPTZ,
  verified_by        BIGINT REFERENCES public.users(id),
  verified_at        TIMESTAMPTZ,
  rejected_at        TIMESTAMPTZ,
  rejection_reason   TEXT,
  admin_notes        TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A UTR may only fund one active QR payment at a time. Rejected UTRs are
-- released so a user can re-submit if the admin made a mistake.
CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_active_utr
  ON public.qr_payment_details (LOWER(utr_submitted))
  WHERE utr_submitted IS NOT NULL AND rejected_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_qr_expiry ON public.qr_payment_details(expiry_at);
CREATE INDEX IF NOT EXISTS idx_qr_payment ON public.qr_payment_details(payment_id);

-- RLS: users can only read QR details for their own payments.
ALTER TABLE public.qr_payment_details ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS qr_pay_self ON public.qr_payment_details;
CREATE POLICY qr_pay_self ON public.qr_payment_details FOR SELECT
  USING (payment_id IN (
    SELECT id FROM public.payments WHERE user_id = public.current_user_id()
  ));
