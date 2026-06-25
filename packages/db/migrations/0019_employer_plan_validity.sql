-- ============================================================
-- Backfill employer plan validity.
--
-- The live `plans` rows were seeded from a pre-v3 dataset and carry
-- duration = NULL, so every paid employer plan showed "No expiry" and
-- grantEmployerPlan set no current_plan_expiry. The app already supports
-- validity (PriceCard renders "<n> days"; planExpiryCron hides jobs on
-- lapse) — only the data was missing.
--
-- Surgical: sets ONLY `duration` per plan_key. Prices, features, quotas and
-- feature_flags are left untouched. Idempotent. Free and Assisted stay NULL
-- (no expiry) and are intentionally not touched.
-- ============================================================

UPDATE public.plans SET duration = 7  WHERE plan_key = 'emp_basic_249'      AND duration IS DISTINCT FROM 7;
UPDATE public.plans SET duration = 30 WHERE plan_key = 'emp_standard_599'   AND duration IS DISTINCT FROM 30;
UPDATE public.plans SET duration = 30 WHERE plan_key = 'emp_popular_1149'   AND duration IS DISTINCT FROM 30;
UPDATE public.plans SET duration = 45 WHERE plan_key = 'emp_smart_1749'     AND duration IS DISTINCT FROM 45;
UPDATE public.plans SET duration = 45 WHERE plan_key = 'emp_corporate_2499' AND duration IS DISTINCT FROM 45;
