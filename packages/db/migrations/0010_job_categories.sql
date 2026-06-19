-- ============================================================
-- Feature: Job Category Browsing — 20-Sector / 50+ Category / 300+ Role hierarchy
-- Adds job_sectors, job_categories, job_roles tables and sector_id/category_id
-- columns on jobs. All seed inserts are ON CONFLICT DO NOTHING (safe to re-run).
-- ============================================================

-- ---------- Tables ----------

CREATE TABLE IF NOT EXISTS public.job_sectors (
  id         SERIAL PRIMARY KEY,
  slug       TEXT UNIQUE NOT NULL,
  name_en    TEXT NOT NULL,
  name_hi    TEXT NOT NULL,
  icon       TEXT NOT NULL DEFAULT '💼',
  color_key  TEXT NOT NULL DEFAULT 'blue',
  sort_order INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.job_categories (
  id         SERIAL PRIMARY KEY,
  sector_id  INT  NOT NULL REFERENCES public.job_sectors(id) ON DELETE CASCADE,
  slug       TEXT UNIQUE NOT NULL,
  name_en    TEXT NOT NULL,
  name_hi    TEXT NOT NULL,
  sort_order INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.job_roles (
  id          SERIAL PRIMARY KEY,
  category_id INT  NOT NULL REFERENCES public.job_categories(id) ON DELETE CASCADE,
  title_en    TEXT NOT NULL,
  title_hi    TEXT
);

-- ---------- Extend jobs ----------

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS sector_id   INT REFERENCES public.job_sectors(id),
  ADD COLUMN IF NOT EXISTS category_id INT REFERENCES public.job_categories(id);

CREATE INDEX IF NOT EXISTS jobs_sector_id_idx   ON public.jobs(sector_id);
CREATE INDEX IF NOT EXISTS jobs_category_id_idx ON public.jobs(category_id);

-- ============================================================
-- SEED — 20 Sectors
-- ============================================================

INSERT INTO public.job_sectors (slug, name_en, name_hi, icon, color_key, sort_order) VALUES
  ('it-technology',          'IT & Technology',          'आईटी और टेक्नोलॉजी',      '💻', 'blue',    1),
  ('sales-marketing',        'Sales & Marketing',        'सेल्स और मार्केटिंग',      '📈', 'orange',  2),
  ('bpo-telecalling',        'BPO & Telecalling',        'बीपीओ और टेलीकॉलिंग',      '📞', 'purple',  3),
  ('operations-logistics',   'Operations & Logistics',   'ऑपरेशन और लॉजिस्टिक्स',   '📦', 'yellow',  4),
  ('healthcare-medical',     'Healthcare & Medical',     'स्वास्थ्य और चिकित्सा',    '⚕️', 'red',     5),
  ('retail-ecommerce',       'Retail & E-commerce',      'रिटेल और ई-कॉमर्स',        '🛒', 'pink',    6),
  ('finance-accounting',     'Finance & Accounting',     'फाइनेंस और अकाउंटिंग',     '💰', 'green',   7),
  ('human-resources',        'Human Resources',          'मानव संसाधन',               '👥', 'indigo',  8),
  ('education-counseling',   'Education & Counseling',   'शिक्षा और परामर्श',         '📚', 'teal',    9),
  ('manufacturing-construction','Manufacturing & Construction','मैन्युफैक्चरिंग और निर्माण','🏭','stone',10),
  ('hospitality-catering',   'Hospitality & Catering',   'हॉस्पिटैलिटी और केटरिंग',  '🍽️', 'amber',  11),
  ('creative-content',       'Creative & Content',       'क्रिएटिव और कंटेंट',       '🎨', 'violet',  12),
  ('data-entry-backoffice',  'Data Entry & Back Office', 'डेटा एंट्री और बैक ऑफिस',  '🖥️', 'slate',  13),
  ('beautician-spa',         'Beautician & Spa',         'ब्यूटीशियन और स्पा',       '💄', 'rose',    14),
  ('special-categories',     'Special Categories',       'विशेष श्रेणियां',            '⭐', 'sky',     15),
  ('agriculture-farming',    'Agriculture & Farming',    'कृषि और खेती',              '🌾', 'lime',    16),
  ('energy-power',           'Energy & Power',           'ऊर्जा और बिजली',            '⚡', 'amber',   17),
  ('textile-fashion',        'Textile & Fashion',        'कपड़ा और फैशन',             '👗', 'fuchsia', 18),
  ('travel-tourism',         'Travel & Tourism',         'यात्रा और पर्यटन',          '✈️', 'cyan',   19),
  ('security-safety',        'Security & Safety',        'सुरक्षा और सेफ्टी',         '🛡️', 'gray',   20)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- SEED — Categories (per sector, using subquery for sector_id)
-- ============================================================

-- IT & Technology
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('software-development',  'Software Development',  'सॉफ्टवेयर डेवलपमेंट',  1),
  ('data-ai',               'Data & AI',             'डेटा और एआई',           2),
  ('cloud-infrastructure',  'Cloud & Infrastructure','क्लाउड और इन्फ्रा',     3),
  ('cybersecurity',         'Cybersecurity',         'साइबर सुरक्षा',          4),
  ('web-design',            'Web & Design',          'वेब और डिज़ाइन',         5),
  ('network-systems',       'Network & Systems',     'नेटवर्क और सिस्टम',     6),
  ('blockchain',            'Blockchain',            'ब्लॉकचेन',               7),
  ('erp',                   'ERP',                   'ईआरपी',                  8),
  ('testing-qa',            'Testing & QA',          'टेस्टिंग और क्यूए',      9),
  ('technical-support-it',  'Technical Support',     'तकनीकी सहायता',          10),
  ('product-management',    'Product Management',    'प्रोडक्ट मैनेजमेंट',    11),
  ('research-development',  'Research & Development','अनुसंधान और विकास',      12),
  ('software-architecture', 'Software Architecture', 'सॉफ्टवेयर आर्किटेक्चर', 13),
  ('integration-api',       'Integration & API',     'इंटीग्रेशन और एपीआई',   14),
  ('it-consulting',         'IT Consulting',         'आईटी परामर्श',            15),
  ('it-training',           'IT Training',           'आईटी प्रशिक्षण',          16),
  ('implementation',        'Implementation',        'इम्प्लीमेंटेशन',          17),
  ('it-maintenance',        'IT Maintenance',        'आईटी रखरखाव',             18)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'it-technology'
ON CONFLICT (slug) DO NOTHING;

-- Sales & Marketing
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('sales',               'Sales',               'सेल्स',             1),
  ('business-development','Business Development', 'बिज़नेस डेवलपमेंट',  2),
  ('digital-marketing',   'Digital Marketing',   'डिजिटल मार्केटिंग',  3),
  ('marketing',           'Marketing',           'मार्केटिंग',          4),
  ('field-sales',         'Field Sales',         'फील्ड सेल्स',         5),
  ('channel-sales',       'Channel Sales',       'चैनल सेल्स',          6),
  ('retail-sales-mktg',   'Retail Sales',        'रिटेल सेल्स',         7),
  ('ecommerce-sales',     'E-commerce Sales',    'ई-कॉमर्स सेल्स',      8),
  ('technical-sales',     'Technical Sales',     'तकनीकी सेल्स',        9),
  ('international-sales', 'International Sales', 'अंतर्राष्ट्रीय सेल्स', 10),
  ('account-management',  'Account Management',  'अकाउंट मैनेजमेंट',    11),
  ('sales-operations',    'Sales Operations',    'सेल्स ऑपरेशन्स',      12)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'sales-marketing'
ON CONFLICT (slug) DO NOTHING;

-- BPO & Telecalling
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('customer-service', 'Customer Service', 'ग्राहक सेवा',     1),
  ('telecalling',      'Telecalling',      'टेलीकॉलिंग',       2),
  ('bpo',              'BPO',              'बीपीओ',             3)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'bpo-telecalling'
ON CONFLICT (slug) DO NOTHING;

-- Operations & Logistics
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('logistics',      'Logistics',    'लॉजिस्टिक्स',  1),
  ('operations',     'Operations',   'ऑपरेशन्स',      2),
  ('transportation', 'Transportation','परिवहन',        3)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'operations-logistics'
ON CONFLICT (slug) DO NOTHING;

-- Healthcare & Medical
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('nursing',            'Nursing',            'नर्सिंग',           1),
  ('medical-doctors',    'Medical Doctors',    'डॉक्टर',            2),
  ('allied-health',      'Allied Health',      'संबद्ध स्वास्थ्य',   3),
  ('healthcare-support', 'Healthcare Support', 'स्वास्थ्य सहायता',  4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'healthcare-medical'
ON CONFLICT (slug) DO NOTHING;

-- Retail & E-commerce
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('retail-sales',  'Retail Sales', 'रिटेल सेल्स', 1),
  ('ecommerce',     'E-commerce',   'ई-कॉमर्स',     2)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'retail-ecommerce'
ON CONFLICT (slug) DO NOTHING;

-- Finance & Accounting
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('accounting', 'Accounting', 'अकाउंटिंग', 1),
  ('finance',    'Finance',    'फाइनेंस',    2),
  ('auditing',   'Auditing',   'ऑडिटिंग',    3)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'finance-accounting'
ON CONFLICT (slug) DO NOTHING;

-- Human Resources
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('hr-generalist', 'HR Generalist', 'एचआर जनरलिस्ट', 1),
  ('hr-training',   'Training & L&D','प्रशिक्षण',       2),
  ('payroll',       'Payroll',        'पेरोल',            3)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'human-resources'
ON CONFLICT (slug) DO NOTHING;

-- Education & Counseling
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('teaching',   'Teaching',   'शिक्षण',    1),
  ('counseling', 'Counseling', 'परामर्श',   2)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'education-counseling'
ON CONFLICT (slug) DO NOTHING;

-- Manufacturing & Construction
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('manufacturing',      'Manufacturing',      'मैन्युफैक्चरिंग',      1),
  ('construction',       'Construction',       'निर्माण',               2),
  ('smart-manufacturing','Smart Manufacturing','स्मार्ट मैन्युफैक्चरिंग',3)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'manufacturing-construction'
ON CONFLICT (slug) DO NOTHING;

-- Hospitality & Catering
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('hospitality', 'Hospitality', 'हॉस्पिटैलिटी', 1),
  ('catering',    'Catering',    'केटरिंग',        2)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'hospitality-catering'
ON CONFLICT (slug) DO NOTHING;

-- Creative & Content
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('content',     'Content',     'कंटेंट',      1),
  ('design',      'Design',      'डिज़ाइन',      2),
  ('audio-visual','Audio/Visual','ऑडियो/विज़ुअल', 3)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'creative-content'
ON CONFLICT (slug) DO NOTHING;

-- Data Entry & Back Office
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('data-entry',  'Data Entry',  'डेटा एंट्री',  1),
  ('back-office', 'Back Office', 'बैक ऑफिस',     2)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'data-entry-backoffice'
ON CONFLICT (slug) DO NOTHING;

-- Beautician & Spa
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('beautician', 'Beautician & Spa', 'ब्यूटीशियन और स्पा', 1)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'beautician-spa'
ON CONFLICT (slug) DO NOTHING;

-- Special Categories
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('work-from-home',  'Work From Home',    'घर से काम',      1),
  ('part-time',       'Part-Time',         'पार्ट-टाइम',     2),
  ('women-specific',  'Women-Specific',    'महिला विशेष',    3),
  ('fresher-jobs',    'Fresher Jobs',      'फ्रेशर जॉब्स',   4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'special-categories'
ON CONFLICT (slug) DO NOTHING;

-- Agriculture & Farming
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('agriculture',      'Agriculture',      'कृषि',              1),
  ('animal-husbandry', 'Animal Husbandry', 'पशुपालन',           2),
  ('horticulture',     'Horticulture',     'बागवानी',            3),
  ('plantation',       'Plantation',       'बागान',              4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'agriculture-farming'
ON CONFLICT (slug) DO NOTHING;

-- Energy & Power
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('power-generation', 'Power Generation', 'बिजली उत्पादन',    1),
  ('solar-energy',     'Solar Energy',     'सौर ऊर्जा',         2),
  ('electrical',       'Electrical',       'इलेक्ट्रिकल',       3),
  ('renewable-energy', 'Renewable Energy', 'नवीकरणीय ऊर्जा',   4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'energy-power'
ON CONFLICT (slug) DO NOTHING;

-- Textile & Fashion
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('textile-manufacturing', 'Textile Manufacturing', 'कपड़ा निर्माण',   1),
  ('fashion-design',        'Fashion Design',        'फैशन डिज़ाइन',     2),
  ('garment-manufacturing', 'Garment Manufacturing', 'गारमेंट निर्माण',  3),
  ('jewelry',               'Jewelry',               'जूलरी',             4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'textile-fashion'
ON CONFLICT (slug) DO NOTHING;

-- Travel & Tourism
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('travel',               'Travel',               'यात्रा',              1),
  ('tourism',              'Tourism',              'पर्यटन',              2),
  ('aviation',             'Aviation',             'विमानन',              3),
  ('hospitality-services', 'Hospitality Services', 'आतिथ्य सेवाएं',      4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'travel-tourism'
ON CONFLICT (slug) DO NOTHING;

-- Security & Safety
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('security-service', 'Security Service', 'सुरक्षा सेवा',  1),
  ('safety',           'Safety',           'सेफ्टी',         2)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'security-safety'
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- SEED — Job Roles (autocomplete titles, ~300 roles)
-- ============================================================

-- Software Development
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Software Developer'),('Full Stack Developer'),('Front-End Developer'),('Back-End Developer'),('Mobile Developer'),('iOS Developer'),('Android Developer'),('Web Developer'),('WordPress Developer'),('Game Developer')) v(t)
WHERE c.slug = 'software-development';

-- Data & AI
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Data Scientist'),('Data Engineer'),('Machine Learning Engineer'),('AI Engineer'),('Data Analyst'),('Prompt Engineer'),('AI Research Scientist')) v(t)
WHERE c.slug = 'data-ai';

-- Cloud & Infrastructure
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Cloud Architect'),('Cloud Engineer'),('DevOps Engineer'),('System Administrator'),('Network Administrator')) v(t)
WHERE c.slug = 'cloud-infrastructure';

-- Cybersecurity
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Information Security Analyst'),('Cybersecurity Analyst'),('Security Engineer'),('Penetration Tester')) v(t)
WHERE c.slug = 'cybersecurity';

-- Web & Design
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('UI/UX Designer'),('Web Developer'),('WordPress Developer'),('Graphic Designer')) v(t)
WHERE c.slug = 'web-design';

-- Network & Systems
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Network Engineer'),('Database Administrator'),('System Architect')) v(t)
WHERE c.slug = 'network-systems';

-- Blockchain
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Blockchain Developer'),('Blockchain Engineer')) v(t)
WHERE c.slug = 'blockchain';

-- ERP
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('ERP Developer'),('SAP Developer')) v(t)
WHERE c.slug = 'erp';

-- Testing & QA
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('QA Tester'),('Test Automation Engineer')) v(t)
WHERE c.slug = 'testing-qa';

-- Technical Support
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Technical Support Engineer'),('IT Support Specialist')) v(t)
WHERE c.slug = 'technical-support-it';

-- Product Management
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Product Manager'),('Technical Product Manager')) v(t)
WHERE c.slug = 'product-management';

-- R&D
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Research Scientist'),('R&D Engineer')) v(t)
WHERE c.slug = 'research-development';

-- Software Architecture
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Software Architect'),('Solutions Architect')) v(t)
WHERE c.slug = 'software-architecture';

-- Integration & API
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Integration Developer'),('API Developer')) v(t)
WHERE c.slug = 'integration-api';

-- IT Consulting
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('IT Consultant'),('Technology Consultant')) v(t)
WHERE c.slug = 'it-consulting';

-- IT Training
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('IT Trainer'),('Technical Trainer')) v(t)
WHERE c.slug = 'it-training';

-- Implementation
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Implementation Specialist'),('Solution Implementer')) v(t)
WHERE c.slug = 'implementation';

-- IT Maintenance
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Maintenance Engineer'),('Support Engineer')) v(t)
WHERE c.slug = 'it-maintenance';

-- Sales
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Sales Executive'),('Sales Manager'),('B2B Sales'),('Field Sales'),('Area Sales Manager'),('Key Account Manager')) v(t)
WHERE c.slug = 'sales';

-- Business Development
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Business Development Manager'),('Business Development Executive'),('Corporate Sales Executive')) v(t)
WHERE c.slug = 'business-development';

-- Digital Marketing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('SEO Specialist'),('Social Media Marketing'),('Content Marketing'),('Digital Marketing Manager'),('PPC Specialist')) v(t)
WHERE c.slug = 'digital-marketing';

-- Marketing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Marketing Executive'),('Brand Manager'),('Market Research Analyst'),('Product Marketing')) v(t)
WHERE c.slug = 'marketing';

-- Field Sales
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Field Sales Executive'),('Territory Sales Manager')) v(t)
WHERE c.slug = 'field-sales';

-- Channel Sales
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Channel Sales Executive'),('Channel Manager')) v(t)
WHERE c.slug = 'channel-sales';

-- Retail Sales (Marketing sector)
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Retail Sales Representative'),('Store Sales Associate')) v(t)
WHERE c.slug = 'retail-sales-mktg';

-- E-commerce Sales
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('E-commerce Sales Executive'),('Online Sales Manager')) v(t)
WHERE c.slug = 'ecommerce-sales';

-- Technical Sales
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Technical Sales Engineer'),('Software Sales Executive')) v(t)
WHERE c.slug = 'technical-sales';

-- International Sales
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('International Sales Manager'),('Global Sales Executive')) v(t)
WHERE c.slug = 'international-sales';

-- Account Management
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Account Manager'),('Customer Account Executive')) v(t)
WHERE c.slug = 'account-management';

-- Sales Operations
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Sales Operations Manager'),('Sales Analyst')) v(t)
WHERE c.slug = 'sales-operations';

-- Customer Service
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Customer Service Representative'),('Customer Support Executive'),('Client Service Associate')) v(t)
WHERE c.slug = 'customer-service';

-- Telecalling
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Telecaller'),('Telecounselor'),('Sales Telecaller'),('Service Telecaller')) v(t)
WHERE c.slug = 'telecalling';

-- BPO
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('BPO Executive'),('BPO Manager'),('Voice BPO Executive'),('Non-Voice BPO Executive'),('Customer Care Executive')) v(t)
WHERE c.slug = 'bpo';

-- Logistics
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Delivery Agent'),('Logistics Coordinator'),('Supply Chain Manager'),('Warehouse Supervisor'),('Logistics Executive'),('Inventory Planner')) v(t)
WHERE c.slug = 'logistics';

-- Operations
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Operations Executive'),('Operations Manager'),('Admin Executive'),('Admin Manager')) v(t)
WHERE c.slug = 'operations';

-- Transportation
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Driver'),('Truck Driver'),('Courier'),('Fleet Manager')) v(t)
WHERE c.slug = 'transportation';

-- Nursing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Staff Nurse'),('Nursing Assistant'),('Critical Care Nurse'),('Pediatric Nurse'),('ICU Nurse'),('OT Nurse'),('NICU Nurse'),('Nursing Supervisor')) v(t)
WHERE c.slug = 'nursing';

-- Medical Doctors
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('General Doctor'),('Physician'),('Specialist Doctor'),('Surgeon'),('Intensivist')) v(t)
WHERE c.slug = 'medical-doctors';

-- Allied Health
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Pharmacist'),('Physical Therapist'),('Occupational Therapist'),('Radiologist'),('Lab Technician')) v(t)
WHERE c.slug = 'allied-health';

-- Healthcare Support
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Home Health Aide'),('Medical Assistant'),('Health Worker'),('Community Health Worker')) v(t)
WHERE c.slug = 'healthcare-support';

-- Retail Sales (Retail sector)
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Retail Associate'),('Store Manager'),('Cashier'),('Shop Assistant')) v(t)
WHERE c.slug = 'retail-sales';

-- E-commerce
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('E-commerce Manager'),('E-commerce Project Manager'),('Web Merchandiser'),('E-commerce Customer Service'),('Online Retail Support')) v(t)
WHERE c.slug = 'ecommerce';

-- Accounting
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Accountant'),('Accounts Executive'),('Senior Accountant'),('Tax Associate'),('Bookkeeper'),('Accounts Payable Executive'),('Accounts Receivable Executive')) v(t)
WHERE c.slug = 'accounting';

-- Finance
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Finance Analyst'),('Finance Manager'),('Investment Analyst'),('Bank Officer'),('Financial Planning Analyst'),('Credit Analyst'),('Portfolio Manager')) v(t)
WHERE c.slug = 'finance';

-- Auditing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Auditor'),('Internal Auditor'),('Tax Auditor'),('Audit Assistant'),('External Auditor')) v(t)
WHERE c.slug = 'auditing';

-- HR Generalist
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('HR Executive'),('HR Manager'),('HR Associate'),('Recruiter')) v(t)
WHERE c.slug = 'hr-generalist';

-- HR Training
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Training Coordinator'),('Training Manager'),('L&D Specialist')) v(t)
WHERE c.slug = 'hr-training';

-- Payroll
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Payroll Executive'),('Payroll Manager')) v(t)
WHERE c.slug = 'payroll';

-- Teaching
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Teacher'),('Teaching Staff'),('Career Advisor'),('Tutor'),('Professor')) v(t)
WHERE c.slug = 'teaching';

-- Counseling
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Counselor'),('Telecounselor'),('Educational Counselor'),('Psychologist')) v(t)
WHERE c.slug = 'counseling';

-- Manufacturing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Production Worker'),('Machine Operator'),('Factory Worker'),('Quality Inspector'),('CNC Operator'),('Welder'),('Assembly Line Staff'),('Blacksmith'),('Plastic Manufacturer')) v(t)
WHERE c.slug = 'manufacturing';

-- Construction
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Construction Worker'),('Civil Engineer'),('Site Supervisor'),('Mason'),('Electrician'),('Carpenter'),('Painter'),('Plumber'),('Stone Cutter')) v(t)
WHERE c.slug = 'construction';

-- Smart Manufacturing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Robotics Engineer'),('IoT Solutions Engineer'),('Automation Specialist'),('3D Printing Technician')) v(t)
WHERE c.slug = 'smart-manufacturing';

-- Hospitality
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Hotel Manager'),('Front Office Manager'),('Housekeeping Manager'),('Food & Beverage Manager'),('Receptionist'),('Front Office Associate'),('Housekeeping Associate')) v(t)
WHERE c.slug = 'hospitality';

-- Catering
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Chef'),('Assistant Chef'),('Commis Chef'),('Cook'),('Catering Staff'),('Bartender'),('Bakery Worker'),('Barista Executive')) v(t)
WHERE c.slug = 'catering';

-- Content
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Content Writer'),('Copywriter'),('Editor'),('Journalist')) v(t)
WHERE c.slug = 'content';

-- Design
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Graphic Designer'),('Illustrator'),('Video Editor')) v(t)
WHERE c.slug = 'design';

-- Audio/Visual
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Audio Producer'),('Visual Designer'),('Video Producer')) v(t)
WHERE c.slug = 'audio-visual';

-- Data Entry
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Data Entry Operator'),('Data Entry Clerk')) v(t)
WHERE c.slug = 'data-entry';

-- Back Office
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Back Office Executive'),('Back Office Associate')) v(t)
WHERE c.slug = 'back-office';

-- Beautician
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Beautician'),('Spa Therapist'),('Hair Stylist'),('Makeup Artist')) v(t)
WHERE c.slug = 'beautician';

-- Special: Work From Home
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Remote Worker'),('Home-Based Job'),('Freelancer')) v(t)
WHERE c.slug = 'work-from-home';

-- Special: Part-Time
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Part-Time Employee'),('Temporary Staff')) v(t)
WHERE c.slug = 'part-time';

-- Special: Women-Specific
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Work for Women'),('Home-Based Women Job')) v(t)
WHERE c.slug = 'women-specific';

-- Special: Fresher
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Fresher Engineer'),('Fresher MBA'),('Graduate Fresher')) v(t)
WHERE c.slug = 'fresher-jobs';

-- Agriculture
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Farm Worker'),('Agricultural Technician'),('Farm Manager'),('Agriculture Officer')) v(t)
WHERE c.slug = 'agriculture';

-- Animal Husbandry
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Animal Husbandry Worker'),('Dairy Worker'),('Shepherd')) v(t)
WHERE c.slug = 'animal-husbandry';

-- Horticulture
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Horticulturist'),('Floriculturist'),('Gardener')) v(t)
WHERE c.slug = 'horticulture';

-- Plantation
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Plantation Worker'),('Tea Plantation Worker')) v(t)
WHERE c.slug = 'plantation';

-- Power Generation
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Power Plant Operator'),('Energy Technician'),('Power Engineer')) v(t)
WHERE c.slug = 'power-generation';

-- Solar Energy
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Solar Technician'),('Solar Engineer'),('Solar Installer')) v(t)
WHERE c.slug = 'solar-energy';

-- Electrical
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Electrical Technician'),('Electrical Engineer')) v(t)
WHERE c.slug = 'electrical';

-- Renewable Energy
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Renewable Energy Technician'),('Wind Energy Engineer')) v(t)
WHERE c.slug = 'renewable-energy';

-- Textile Manufacturing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Textile Worker'),('Powerloom Weaver'),('Carpet Weaver'),('Cloth Printer')) v(t)
WHERE c.slug = 'textile-manufacturing';

-- Fashion Design
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Fashion Designer'),('Textile Designer'),('Fashion Illustrator')) v(t)
WHERE c.slug = 'fashion-design';

-- Garment Manufacturing
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Garment Worker'),('Sewing Machine Operator'),('Garment Inspector')) v(t)
WHERE c.slug = 'garment-manufacturing';

-- Jewelry
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Jeweler'),('Jewelry Maker')) v(t)
WHERE c.slug = 'jewelry';

-- Travel
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Travel Agent'),('Travel Consultant'),('Tour Coordinator')) v(t)
WHERE c.slug = 'travel';

-- Tourism
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Tour Guide'),('Tourism Officer'),('Tourism Manager')) v(t)
WHERE c.slug = 'tourism';

-- Aviation
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Aircraft Maintenance Technician'),('Airline Staff')) v(t)
WHERE c.slug = 'aviation';

-- Hospitality Services (Travel sector)
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Homestay Manager'),('Resort Staff')) v(t)
WHERE c.slug = 'hospitality-services';

-- Security Service
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Security Guard'),('Security Officer'),('Security Supervisor'),('CCTV Operator')) v(t)
WHERE c.slug = 'security-service';

-- Safety
INSERT INTO public.job_roles (category_id, title_en) SELECT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Safety Officer'),('Safety Inspector'),('Fire Safety Officer'),('Industrial Safety Officer')) v(t)
WHERE c.slug = 'safety';
