-- ============================================================
-- Seed: plans (dynamic pricing), notification templates,
-- commission rules, default admin user.
-- ============================================================

-- Candidate plans (Section 9.1)
INSERT INTO public.plans (plan_key, plan_name, price, duration, features, plan_type, payment_type) VALUES
  ('ats_resume_generator', 'ATS Resume Generator',            149, NULL, ARRAY['Corporate/Modern/Simple templates','PDF download','Unlimited regeneration'], 'candidate', 'resume_generator'),
  ('resume_analyzer',      'Resume Analyzer',                  99, NULL, ARRAY['Keyword match score','Section-wise scoring','Actionable suggestions'], 'candidate', 'resume_analyzer'),
  ('profile_boost_3',      'Profile Booster — 3 days',         99, 3,    ARRAY['Top of recruiter searches','Priority ranking'], 'candidate', 'profile_boost'),
  ('profile_boost_7',      'Profile Booster — 7 days',        199, 7,    ARRAY['Top of recruiter searches','Priority ranking'], 'candidate', 'profile_boost'),
  ('profile_boost_30',     'Profile Booster — 30 days',       499, 30,   ARRAY['Top of recruiter searches','Priority ranking','Highlighted badge'], 'candidate', 'profile_boost'),
  ('resume_rewrite',       'Professional Resume Rewrite',     499, NULL, ARRAY['Expert-written resume','ATS-optimized','2 revisions'], 'candidate', 'resume_service'),
  ('interview_prep',       'Interview Preparation',           299, NULL, ARRAY['Mock interview','Role-specific Q&A','Feedback report'], 'candidate', 'interview_prep'),
  ('career_boost_pack',    'Career Boost Pack (Bundle)',      699, 7,    ARRAY['Resume Generator','Resume Analyzer','7-day Boost','Interview Prep'], 'candidate', 'career_boost_pack')
ON CONFLICT (plan_key) DO UPDATE SET price = EXCLUDED.price, features = EXCLUDED.features;

-- Employer plans (Section 9.2)
INSERT INTO public.plans (plan_key, plan_name, price, duration, credits, features, plan_type, payment_type) VALUES
  ('emp_basic',    'Basic — 10 Job Posts',              1000, NULL, 10, ARRAY['10 job posts','Email support'], 'employer', 'employer_credits'),
  ('emp_standard', 'Standard — 25 Job Posts',           2500, NULL, 25, ARRAY['25 job posts','Priority support','Verified badge'], 'employer', 'employer_credits'),
  ('emp_premium',  'Premium — 50 Job Posts',            5000, NULL, 50, ARRAY['50 job posts','Dedicated support','Featured company'], 'employer', 'employer_credits'),
  ('feat_homepage', 'Featured Job (Homepage) — 7 days',  500, 7,    NULL, ARRAY['Homepage carousel placement'], 'employer', 'featured_job'),
  ('feat_topsearch','Top Search Placement — 7 days',     300, 7,    NULL, ARRAY['Top of search results'], 'employer', 'featured_job')
ON CONFLICT (plan_key) DO UPDATE SET price = EXCLUDED.price, features = EXCLUDED.features;

-- Notification templates (EN/HI)
INSERT INTO public.notification_templates (key, title_en, body_en, title_hi, body_hi, type) VALUES
  ('job_match',         'New job match', 'New job matching your profile: {{job_title}} at {{company}} — Apply Now', 'नई जॉब आपके लिए', 'आपकी प्रोफाइल से मैच करती नई जॉब: {{job_title}} — {{company}}', 'job_alert'),
  ('app_viewed',        'Application viewed', 'A recruiter viewed your application for {{job_title}}', 'आवेदन देखा गया', '{{job_title}} के लिए आपका आवेदन देखा गया', 'application_update'),
  ('app_shortlisted',   'You are shortlisted!', 'You''ve been shortlisted for {{job_title}} at {{company}}!', 'आप शॉर्टलिस्ट हुए!', '{{company}} में {{job_title}} के लिए आप शॉर्टलिस्ट हुए!', 'application_update'),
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
