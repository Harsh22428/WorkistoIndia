-- ============================================================
-- 0039 — ARC activation fee: priced plan row + payment tracking
--
-- ₹299, one-time, charged at the end of ARC registration (step 4, after the
-- KYC documents). It exists as a `plans` row rather than a constant in code
-- because /payment/create-order derives every amount server-side from that
-- table — a client-supplied price is how people underpay.
--
-- Uses the enum values added by 0038 (separate file: a new enum value cannot
-- be used in the transaction that added it).
-- ============================================================

INSERT INTO public.plans (plan_key, plan_name, price, duration, credits, features, plan_type, payment_type, active)
VALUES (
  'arc_activation',
  'ARC Account Activation',
  299.00,
  NULL,           -- one-time charge, not a subscription
  NULL,
  ARRAY[
    'One-time account activation',
    'KYC verification by our team',
    'Your own ARC referral code'
  ],
  'partner',
  'arc_activation',
  TRUE
)
ON CONFLICT (plan_key) DO UPDATE
  SET price = EXCLUDED.price, plan_name = EXCLUDED.plan_name, active = TRUE;

-- When the activation fee was confirmed. NULL = not paid yet, which is what
-- the dashboard shows the partner a "pay to activate" prompt for. Payment is
-- verified by an admin against the bank statement (QR/UPI flow), so this is
-- stamped by the activation side-effect, never by the client.
ALTER TABLE public.arc_profiles
  ADD COLUMN IF NOT EXISTS activation_paid_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS activation_payment_id BIGINT;

NOTIFY pgrst, 'reload schema';
