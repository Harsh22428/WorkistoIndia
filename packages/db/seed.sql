-- ============================================================
-- Seed: plans (dynamic pricing), notification templates,
-- commission rules, default admin user.
-- ============================================================

-- ============================================================
-- Pricing v2 (see docs/PRD-pricing-plans.md)
-- Candidate and employer families are fully separate. Employer tiers carry
-- NO validity (duration = NULL). Basic ₹249 is "free during promo" via
-- price = 0 + list_price = 249 (strike-through in UI).
-- ============================================================

-- ---------- Candidate à-la-carte services (unchanged, standalone) ----------
INSERT INTO public.plans (plan_key, plan_name, price, duration, features, plan_type, payment_type) VALUES
  ('ats_resume_generator', 'ATS Resume Generator',            149, NULL, ARRAY['Corporate/Modern/Simple templates','PDF download','Unlimited regeneration'], 'candidate', 'resume_generator'),
  ('resume_analyzer',      'Resume Analyzer',                  99, NULL, ARRAY['Keyword match score','Section-wise scoring','Actionable suggestions'], 'candidate', 'resume_analyzer'),
  ('resume_rewrite',       'Professional Resume Rewrite',     499, NULL, ARRAY['Expert-written resume','ATS-optimized','2 revisions'], 'candidate', 'resume_service'),
  ('interview_prep',       'Interview Preparation',           299, NULL, ARRAY['Mock interview','Role-specific Q&A','Feedback report'], 'candidate', 'interview_prep'),
  ('career_boost_pack',    'Career Boost Pack (Bundle)',      699, 7,    ARRAY['Resume Generator','Resume Analyzer','7-day Boost','Interview Prep'], 'candidate', 'career_boost_pack')
ON CONFLICT (plan_key) DO UPDATE SET price = EXCLUDED.price, features = EXCLUDED.features;

-- ---------- Candidate plan tiers (v2) ----------
INSERT INTO public.plans
  (plan_key, plan_name, price, list_price, duration, highlight_days, tier, plan_type, payment_type, is_credit_based, is_contact_sales, feature_flags, features)
VALUES
  ('cand_free',        'Free',     0,    NULL, NULL, NULL, 'free',     'candidate', 'plan_subscription', FALSE, FALSE,
     '{}'::jsonb,
     ARRAY['Unlimited job apply','Listed in employer search (below upgraded profiles)','Job search']),
  ('cand_starter_99',  'Basic (Profile Upgrade Plan)',  59,   99,   30,   30,   'starter',  'candidate', 'plan_subscription', FALSE, FALSE,
     '{"active_tag":true,"profile_score":true,"score_tips":true,"resume_maker":true,"job_alert":true}'::jsonb,
     ARRAY['Unlimited job apply','Active Profile tag','30-day Profile Highlight','Profile Strength Score','Score improvement tips','Resume Maker','Job Alert — Notify me']),
  ('cand_pro_249',     'Recommended (For More Calls)',      159,  249,  30,   30,   'pro',      'candidate', 'plan_subscription', FALSE, FALSE,
     '{"active_tag":true,"profile_score":true,"score_tips":true,"resume_maker":true,"job_alert":true,"verified_filter":true,"whatsapp_alert":true,"verified_badge":true,"hr_cv":true,"visibility_booster":true}'::jsonb,
     ARRAY['Everything in Basic','30-day Profile Highlight','Visibility Booster','Verified Job Search Filter','WhatsApp Job Alert','Verified Candidate Badge (Phone + Email)','HR-format CV']),
  ('cand_premium_599', 'Premium (Career Accelerator)',  399,  599,  45,   45,   'premium',  'candidate', 'plan_subscription', FALSE, FALSE,
     '{"active_tag":true,"profile_score":true,"score_tips":true,"resume_maker":true,"job_alert":true,"verified_filter":true,"whatsapp_alert":true,"verified_badge":true,"hr_cv":true,"visibility_booster":true,"direct_shortlist":true,"ats_cv":true,"priority_interview":true,"profile_booster":true}'::jsonb,
     ARRAY['Everything in Recommended','45-day Profile Highlight','Visibility Booster','Direct Shortlist Queue','HR-format ATS-optimised CV','Priority Interview Slot (assisted by our team)','Profile Booster']),
  ('cand_assisted_999','Assisted', 999,  NULL, NULL, NULL, 'assisted', 'candidate', 'plan_subscription', FALSE, FALSE,
     '{"assisted_support":true,"fast_interview":true}'::jsonb,
     ARRAY['Assisted support by our team','Fastest interview scheduling'])
ON CONFLICT (plan_key) DO UPDATE SET
  plan_name = EXCLUDED.plan_name,
  price = EXCLUDED.price, list_price = EXCLUDED.list_price, duration = EXCLUDED.duration,
  highlight_days = EXCLUDED.highlight_days, tier = EXCLUDED.tier, payment_type = EXCLUDED.payment_type,
  is_credit_based = EXCLUDED.is_credit_based, is_contact_sales = EXCLUDED.is_contact_sales,
  feature_flags = EXCLUDED.feature_flags, features = EXCLUDED.features, active = TRUE;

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

-- Notification templates (EN/HI)
INSERT INTO public.notification_templates (key, title_en, body_en, title_hi, body_hi, type) VALUES
  ('job_match',         'New job match', 'New job matching your profile: {{job_title}} at {{company}} — Apply Now', 'नई जॉब आपके लिए', 'आपकी प्रोफाइल से मैच करती नई जॉब: {{job_title}} — {{company}}', 'job_alert'),
  ('app_viewed',        'Application viewed', 'A recruiter viewed your application for {{job_title}}', 'आवेदन देखा गया', '{{job_title}} के लिए आपका आवेदन देखा गया', 'application_update'),
  ('app_shortlisted',   'You are shortlisted!', 'You''ve been shortlisted for {{job_title}} at {{company}}! Contact the employer at {{employer_phone}} for the next round.', 'आप शॉर्टलिस्ट हुए!', '{{company}} में {{job_title}} के लिए आप शॉर्टलिस्ट हुए! अगले राउंड के लिए नियोक्ता से {{employer_phone}} पर संपर्क करें।', 'application_update'),
  ('app_interview',     'Interview scheduled', 'Interview scheduled for {{date}} — {{details}}', 'इंटरव्यू तय हुआ', 'इंटरव्यू {{date}} को — {{details}}', 'interview'),
  ('app_hired',         'Congratulations!',    'Congratulations! You''ve been hired at {{company}}!', 'बधाई हो!', 'बधाई हो! आप {{company}} में हायर हो गए!', 'application_update'),
  ('app_rejected',      'Application update',  'Your application for {{job_title}} was not selected.', 'आवेदन अपडेट', '{{job_title}} के लिए आपका आवेदन चयनित नहीं हुआ।', 'application_update'),
  ('boost_upsell',      'Boost your profile',  'Your profile appeared in {{n}} searches today. Boost to reach more recruiters.', 'प्रोफाइल बूस्ट करें', 'आज आपकी प्रोफाइल {{n}} बार दिखी। अधिक रिक्रूटर तक पहुँचने के लिए बूस्ट करें।', 'profile_view'),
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
