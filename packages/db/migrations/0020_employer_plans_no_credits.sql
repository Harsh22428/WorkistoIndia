-- ============================================================
-- Convert employer plans to the v3 quota model — NO credits.
--
-- The live `plans` rows had drifted to an old credit/quota-cap model
-- ("129 credits", "Applications per job", "Number Unlocks"). Founder spec:
-- there is no credit plan. This restores the v3 self-contained bundle model
-- (unlimited applications + a combined candidate-database-download counter +
-- an active-job concurrency limit) and strips all credit wording.
--
-- PRICES ARE LEFT AT THE CURRENT LIVE VALUES (per founder: "follow the live
-- price system"): Standard 399/699, Most Popular 699/1299, Smart 999/1749,
-- Corporate 1299/2499. Only the model columns + features change.
-- Free and Assisted are already credit-free and are not touched.
-- Idempotent.
-- ============================================================

-- Trial (Free, MRP 249)
UPDATE public.plans SET
  is_credit_based = FALSE, credits = NULL,
  duration = 7,
  job_post_quota = 1, application_quota = NULL, unlock_quota = 3, cv_download_quota = NULL,
  active_job_limit = 1,
  feature_flags = '{"promo_free":true}'::jsonb,
  features = ARRAY['1 Job Post','Unlimited Applications','3 Candidate Database Downloads (number + CV)','Valid for 7 days']
WHERE plan_key = 'emp_basic_249';

-- Standard (399 / 699)
UPDATE public.plans SET
  is_credit_based = FALSE, credits = NULL,
  duration = 30,
  job_post_quota = 1, application_quota = NULL, unlock_quota = 30, cv_download_quota = NULL,
  active_job_limit = 1,
  feature_flags = '{"active_filter":true}'::jsonb,
  features = ARRAY['1 Job Post','Unlimited Applications','30 Candidate Database Downloads (number + CV)','Active Profile Filter','Valid for 30 days']
WHERE plan_key = 'emp_standard_599';

-- Most Popular / Fast Hiring (699 / 1299)
UPDATE public.plans SET
  is_credit_based = FALSE, credits = NULL,
  duration = 30,
  job_post_quota = 3, application_quota = NULL, unlock_quota = 90, cv_download_quota = NULL,
  active_job_limit = 1,
  feature_flags = '{"active_filter":true,"verified_filter":true,"pmsc":true,"change_job_anytime":true}'::jsonb,
  features = ARRAY['3 Job Posts (1 active at a time, change anytime)','Unlimited Applications','90 Candidate Database Downloads (number + CV)','Active + Verified Profile Filter','Valid for 30 days']
WHERE plan_key = 'emp_popular_1149';

-- Smart Choice (999 / 1749)
UPDATE public.plans SET
  is_credit_based = FALSE, credits = NULL,
  duration = 45,
  job_post_quota = NULL, application_quota = NULL, unlock_quota = 180, cv_download_quota = NULL,
  active_job_limit = 2,
  feature_flags = '{"active_filter":true,"verified_filter":true,"pmsc":true,"change_job_anytime":true}'::jsonb,
  features = ARRAY['Multiple Job Posts (2 active at a time)','Unlimited Applications','180 Candidate Database Downloads (number + CV)','Active + Verified Profile Filter','Change job post anytime','Valid for 45 days']
WHERE plan_key = 'emp_smart_1749';

-- Corporate Choice (1299 / 2499)
UPDATE public.plans SET
  is_credit_based = FALSE, credits = NULL,
  duration = 45,
  job_post_quota = NULL, application_quota = NULL, unlock_quota = 320, cv_download_quota = NULL,
  active_job_limit = 3,
  feature_flags = '{"active_filter":true,"verified_filter":true,"pmsc":true,"direct_shortlist":true,"bulk_hiring":true,"top_placement":true,"change_job_anytime":true}'::jsonb,
  features = ARRAY['Multiple Job Posts (3 active at a time)','Unlimited Applications','320 Candidate Database Downloads (number + CV)','Active + Verified Profile Filter','Direct Shortlist Queue','Change job post anytime','Valid for 45 days']
WHERE plan_key = 'emp_corporate_2499';
