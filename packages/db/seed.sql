-- ============================================================
-- Seed: plans (dynamic pricing), notification templates,
-- commission rules, default admin user.
-- ============================================================

-- ============================================================
-- Pricing (see docs/PRD-pricing-plans.md)
-- Only employers pay. Candidates and ARC partners have no plans (0041).
-- Basic ₹249 is "free during promo" via price = 0 + list_price = 249
-- (strike-through in UI).
-- ============================================================

-- ---------- Employer plan tiers (v3) — self-contained bundles WITH validity ----------
-- duration = plan validity in days (NULL = no expiry, Free only).
-- unlock_quota = COMBINED "candidate database download" counter (number + CV together).
-- cv_download_quota is left NULL (CV is free once the candidate is unlocked).
-- application_quota = NULL everywhere → unlimited applications.
-- job_post_quota = total posts creatable over the plan (NULL = unlimited / multiple).
-- active_job_limit = max simultaneously-live jobs (swap anytime).
INSERT INTO public.plans
  (plan_key, plan_name, price, list_price, duration, credits, job_post_quota, application_quota, unlock_quota, cv_download_quota, active_job_limit,
   tier, plan_type, payment_type, is_credit_based, is_contact_sales, feature_flags, features)
VALUES
  ('emp_free',         'Free',              0,    NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
     'free',         'employer', 'plan_subscription', FALSE, FALSE,
     '{}'::jsonb,
     ARRAY['Create your company profile','Get verified']),
  ('emp_basic_249',    'Trial Plan',        0,    249,  30,   NULL, 1,    NULL, 3,    NULL, 1,
     'basic',        'employer', 'plan_subscription', FALSE, FALSE,
     '{"promo_free":true}'::jsonb,
     ARRAY['1 Job Post','Unlimited Applications','3 Candidate Database Downloads (number + CV)','Valid for 30 days']),
  ('emp_standard_599', 'Standard Plan',     399,  699,  30,   NULL, 1,    NULL, 30,   NULL, 1,
     'standard',     'employer', 'plan_subscription', FALSE, FALSE,
     '{"active_filter":true}'::jsonb,
     ARRAY['1 Job Post','Unlimited Applications','30 Candidate Database Downloads (number + CV)','Active Profile Filter','Valid for 30 days']),
  ('emp_popular_1149', 'Most Popular (Fast Hiring)',      699,  1299, 30,   NULL, 3,    NULL, 90,   NULL, 1,
     'most_popular', 'employer', 'plan_subscription', FALSE, FALSE,
     '{"active_filter":true,"verified_filter":true,"pmsc":true,"change_job_anytime":true}'::jsonb,
     ARRAY['3 Job Posts (1 active at a time, change anytime)','Unlimited Applications','90 Candidate Database Downloads (number + CV)','Active + Verified Profile Filter','Valid for 30 days']),
  ('emp_smart_1749',   'Smart Choice',      999,  1749, 45,   NULL, NULL, NULL, 180,  NULL, 2,
     'smart',        'employer', 'plan_subscription', FALSE, FALSE,
     '{"active_filter":true,"verified_filter":true,"pmsc":true,"change_job_anytime":true}'::jsonb,
     ARRAY['Multiple Job Posts (2 active at a time)','Unlimited Applications','180 Candidate Database Downloads (number + CV)','Active + Verified Profile Filter','Change job post anytime','Valid for 45 days']),
  ('emp_corporate_2499','Corporate Choice', 1299, 2499, 45,   NULL, NULL, NULL, 320,  NULL, 3,
     'corporate',    'employer', 'plan_subscription', FALSE, FALSE,
     '{"active_filter":true,"verified_filter":true,"pmsc":true,"direct_shortlist":true,"bulk_hiring":true,"top_placement":true,"change_job_anytime":true}'::jsonb,
     ARRAY['Multiple Job Posts (3 active at a time)','Unlimited Applications','320 Candidate Database Downloads (number + CV)','Active + Verified Profile Filter','Direct Shortlist Queue','Change job post anytime','Valid for 45 days']),
  ('emp_assisted',     'Assisted Hiring (For Bulk Hiring, Hustle-Free Hiring)',   0,    NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
     'assisted',     'employer', 'plan_subscription', FALSE, TRUE,
     '{"hustle_free":true,"candidate_calling":true,"interview_scheduling":true}'::jsonb,
     ARRAY['We send selected candidates per post','Candidate calling','Interview scheduling','Best for bulk hiring','Custom pricing'])
ON CONFLICT (plan_key) DO UPDATE SET
  plan_name = EXCLUDED.plan_name,
  price = EXCLUDED.price, list_price = EXCLUDED.list_price, duration = EXCLUDED.duration, credits = EXCLUDED.credits,
  job_post_quota = EXCLUDED.job_post_quota, application_quota = EXCLUDED.application_quota,
  unlock_quota = EXCLUDED.unlock_quota, cv_download_quota = EXCLUDED.cv_download_quota, active_job_limit = EXCLUDED.active_job_limit,
  tier = EXCLUDED.tier, payment_type = EXCLUDED.payment_type, is_credit_based = EXCLUDED.is_credit_based,
  is_contact_sales = EXCLUDED.is_contact_sales, feature_flags = EXCLUDED.feature_flags,
  features = EXCLUDED.features, active = TRUE;

-- Featured-job add-ons (kept; standalone from tiers).
INSERT INTO public.plans (plan_key, plan_name, price, duration, credits, features, plan_type, payment_type) VALUES
  ('feat_homepage', 'Featured Job (Homepage) — 7 days',  500, 7,    NULL, ARRAY['Homepage carousel placement'], 'employer', 'featured_job'),
  ('feat_topsearch','Top Search Placement — 7 days',     300, 7,    NULL, ARRAY['Top of search results'], 'employer', 'featured_job')
ON CONFLICT (plan_key) DO UPDATE SET price = EXCLUDED.price, features = EXCLUDED.features;

-- Retire legacy v1 tier/boost packs so they no longer surface on pricing pages.
UPDATE public.plans SET active = FALSE
  WHERE plan_key IN ('emp_basic','emp_standard','emp_premium','profile_boost_3','profile_boost_7','profile_boost_30');
UPDATE public.plans SET active = FALSE WHERE plan_type IN ('candidate', 'partner');

-- Notification templates (EN/HI)
INSERT INTO public.notification_templates (key, title_en, body_en, title_hi, body_hi, type) VALUES
  ('job_match',         'New job match', 'New job matching your profile: {{job_title}} at {{company}} — Apply Now', 'नई जॉब आपके लिए', 'आपकी प्रोफाइल से मैच करती नई जॉब: {{job_title}} — {{company}}', 'job_alert'),
  ('app_viewed',        'Application viewed', 'A recruiter viewed your application for {{job_title}}', 'आवेदन देखा गया', '{{job_title}} के लिए आपका आवेदन देखा गया', 'application_update'),
  ('app_shortlisted',   'You are shortlisted!', 'You''ve been shortlisted for {{job_title}} at {{company}}! Contact the employer at {{employer_phone}} for the next round.', 'आप शॉर्टलिस्ट हुए!', '{{company}} में {{job_title}} के लिए आप शॉर्टलिस्ट हुए! अगले राउंड के लिए नियोक्ता से {{employer_phone}} पर संपर्क करें।', 'application_update'),
  ('app_interview',     'Interview scheduled', 'Interview scheduled for {{date}} — {{details}}', 'इंटरव्यू तय हुआ', 'इंटरव्यू {{date}} को — {{details}}', 'interview'),
  ('app_hired',         'Congratulations!',    'Congratulations! You''ve been hired at {{company}}!', 'बधाई हो!', 'बधाई हो! आप {{company}} में हायर हो गए!', 'application_update'),
  ('app_rejected',      'Application update',  'Your application for {{job_title}} was not selected.', 'आवेदन अपडेट', '{{job_title}} के लिए आपका आवेदन चयनित नहीं हुआ।', 'application_update'),
  ('employer_inactive', 'Candidates waiting',  'You have {{n}} matching candidates waiting. Log in to connect.', 'उम्मीदवार प्रतीक्षारत', '{{n}} मैचिंग उम्मीदवार आपकी प्रतीक्षा में हैं।', 'system'),
  ('superadmin_anomaly_alert', 'Partner anomaly detected', '{{n}} partner(s) flagged for review: {{detail}}', 'पार्टनर अनियमितता', '{{n}} पार्टनर समीक्षा के लिए चिह्नित: {{detail}}', 'system')
ON CONFLICT (key) DO NOTHING;

-- Commission rules (Section 10.2)
INSERT INTO public.commission_rules (event_type, min_amount, max_amount, rate_flat, rate_percent, note) VALUES
  ('candidate_registration', 0, NULL, 15, NULL, 'Base registration fee ₹10–₹20 (avg 15)'),
  ('verified_profile',       0, NULL, 35, NULL, 'Verified profile bonus ₹30–₹40'),
  ('placement',          10000, 15000, 200, NULL, 'Placement in ₹10k–₹15k salary band'),
  ('placement',          15000, 25000, 300, NULL, 'Placement in ₹15k–₹25k salary band'),
  ('placement',          25000, NULL,  500, NULL, 'Placement in ₹25k+ salary band'),
  ('employer_package',    1000,  3000, NULL, 20.00, 'BD: ₹1k–3k package 20%'),
  ('employer_package',    3000,  7000, NULL, 25.00, 'BD: ₹3k–7k package 25%'),
  ('employer_package',    7000, NULL,  NULL, 30.00, 'BD: ₹7k+ package 30%'),
  ('referral',               0, NULL,  100, NULL, 'Generic referral')
ON CONFLICT DO NOTHING;

-- Default admin user (attach auth_id via Supabase Auth separately)
INSERT INTO public.users (email, name, role, admin_role, status)
VALUES ('admin@workistoindia.com', 'Super Admin', 'admin', 'super_admin', 'active')
ON CONFLICT (email) DO NOTHING;
