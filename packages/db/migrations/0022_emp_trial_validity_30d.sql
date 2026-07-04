-- ============================================================
-- Extend the employer Trial plan (emp_basic_249) validity 7 -> 30 days.
--
-- This plan has been running as the free promo plan (feature_flags
-- promo_free) for a while. Founder decision: give trial employers a
-- full 30-day window instead of 7. Surgical: only `duration` and the
-- "Valid for N days" feature label change. Prices/quotas/flags untouched.
-- Idempotent.
-- ============================================================

UPDATE public.plans SET
  duration = 30,
  features = ARRAY['1 Job Post','Unlimited Applications','3 Candidate Database Downloads (number + CV)','Valid for 30 days']
WHERE plan_key = 'emp_basic_249' AND duration IS DISTINCT FROM 30;
