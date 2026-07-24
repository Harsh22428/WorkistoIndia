-- ============================================================
-- 0032_qr_payment_paid_at.sql
-- Add paid_at timestamp to QR payment details so admins can see
-- when the buyer claims the UPI payment was made.
-- ============================================================

ALTER TABLE public.qr_payment_details
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_qr_paid_at ON public.qr_payment_details(paid_at);
