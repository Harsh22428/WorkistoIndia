-- ============================================================
-- Job Roles expansion — adds ~800 employer-supplied job titles to the
-- autocomplete/matching corpus (public.job_roles), on top of the ~300 seeded
-- in 0010. Strategy (approved "Hybrid"):
--   • Fold titles into an existing category where a clean match exists.
--   • Create NEW categories only for buckets with no existing home
--     (Receptionist, Warehouse, Housekeeping, Carpentry, Plumbing, etc.).
--
-- DEDUP: every role insert is guarded by a global, case-insensitive
--   NOT EXISTS (... lower(title_en) ...) so any title already present — in the
--   0010 seed OR earlier in this migration — is skipped. A title therefore
--   lands in exactly one category (the first bucket that claims it) and the
--   whole migration is safe to re-run.
--
-- Titles carry title_en only (title_hi left NULL), matching the 0010 seed.
-- ============================================================

-- ------------------------------------------------------------
-- 1) New categories (16) for buckets with no existing home.
--    sort_order values continue after each sector's existing categories.
-- ------------------------------------------------------------

-- Data Entry & Back Office → Receptionist, Peon / Office Boy
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('receptionist',   'Receptionist / Front Office', 'रिसेप्शनिस्ट / फ्रंट ऑफिस', 3),
  ('peon-office-boy','Peon / Office Boy',           'चपरासी / ऑफिस बॉय',          4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'data-entry-backoffice'
ON CONFLICT (slug) DO NOTHING;

-- Operations & Logistics → Warehouse, Freight & Import-Export
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('warehouse',             'Warehouse',              'वेयरहाउस',                4),
  ('freight-import-export', 'Freight & Import-Export','फ्रेट और आयात-निर्यात',    5)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'operations-logistics'
ON CONFLICT (slug) DO NOTHING;

-- Manufacturing & Construction → trades & field-service buckets
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('architecture-interior',      'Architecture & Interior Design', 'आर्किटेक्चर और इंटीरियर डिज़ाइन', 4),
  ('carpentry',                  'Carpentry',                      'बढ़ईगीरी',                        5),
  ('plumbing',                   'Plumbing',                       'प्लंबिंग',                        6),
  ('automobile-mechanic',        'Automobile & Mechanic',          'ऑटोमोबाइल और मैकेनिक',           7),
  ('labour-helper',              'Labour & Helper',                'मजदूर और हेल्पर',                 8),
  ('field-technician',           'Technician / Field Service',     'टेक्नीशियन / फील्ड सर्विस',       9),
  ('ac-refrigeration-technician','AC & Refrigeration Technician',  'एसी और रेफ्रिजरेशन टेक्नीशियन',   10),
  ('painting',                   'Painting',                       'पेंटिंग',                         11),
  ('quality-compliance',         'Quality & Compliance',           'क्वालिटी और अनुपालन',             12)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'manufacturing-construction'
ON CONFLICT (slug) DO NOTHING;

-- Hospitality & Catering → Housekeeping, Event Management
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('housekeeping',     'Housekeeping',     'हाउसकीपिंग',      3),
  ('event-management', 'Event Management', 'इवेंट मैनेजमेंट',  4)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'hospitality-catering'
ON CONFLICT (slug) DO NOTHING;

-- Special Categories → Legal (no dedicated professional-services sector)
INSERT INTO public.job_categories (sector_id, slug, name_en, name_hi, sort_order)
SELECT s.id, v.slug, v.name_en, v.name_hi, v.sort_order FROM public.job_sectors s
CROSS JOIN (VALUES
  ('legal', 'Legal', 'कानूनी', 5)
) AS v(slug, name_en, name_hi, sort_order)
WHERE s.slug = 'special-categories'
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------
-- 2) Role titles per bucket. Each block is globally deduped.
--    Helper shape:
--      INSERT ... SELECT c.id, v.t FROM job_categories c
--      CROSS JOIN (VALUES ...) v(t)
--      WHERE c.slug = '<target>'
--        AND NOT EXISTS (SELECT 1 FROM job_roles r WHERE lower(r.title_en)=lower(v.t));
-- ------------------------------------------------------------

-- Bucket 1) Back Office / Data Entry → back-office
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Accounts Admin'),('Administrative Assistant'),('Back Office Assistant'),('Back Office Coordinator'),('Back Office Executive'),('Back Office Manager'),('Back Office Operations'),('Back Office Sales Assistant'),('Back Office Sales Executive'),('Back Office Staff'),('Back Office Staff (Male)'),('Back Office Team Leader'),('Banking Assistant'),('Billing and TPA Executive'),('Business Administrator'),('Clerk'),('Cluster Control Executive'),('Computer Operator'),('Counter Billing Executive'),('Data Entry Executive'),('Data Entry Operator'),('Data Operator'),('Data Processing Officer'),('Data Processor'),('Dispatch Executive'),('Dispatcher'),('Document Scanning'),('Document Scanning (Office)'),('Document Verification (Office)'),('EDP Executive / Electronic Data Processing'),('ERP Executive / MIS'),('Executive Assistant'),('Helpdesk Executive (Office)'),('Junior Clerk'),('Lower Division Clerk (LDC)'),('MIS Executive'),('Office Admin'),('Office Assistant'),('Office Coordinator'),('Office Executive'),('Office Staff'),('Operation Executive'),('Operations Assistant'),('Operations Associate'),('Personal Assistant'),('Private Assistant'),('SAP Operator'),('Secretary'),('Senior Clerk'),('Stenographer'),('Survey Clerk'),('Tally Executive'),('Tally Operator'),('Tally Support Executive'),('Verification Executive'),('Virtual Assistant'),('Ward Secretary')) v(t)
WHERE c.slug = 'back-office' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 2) Customer Support / TeleCaller → customer-service
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('AR Caller'),('BPO Manager'),('BPO Non-Voice Process Executive'),('BPO Team Leader'),('BPO Telecaller'),('Call Center Executive'),('Call Centre Agent'),('Call Centre BPO Executive'),('Call Centre Executive'),('Call Quality Analyst'),('Customer Care Executive'),('Customer Care Manager'),('Customer Care Officer'),('Customer Care Representative'),('Customer Care Service Executive'),('Customer Experience Executive'),('Customer Relationship Associate'),('Customer Relationship Executive'),('Customer Relationship Manager'),('Customer Support Executive'),('Customer Support Team Leader'),('Customer Verification Executive'),('Email & Chat Process Executive'),('Email & Chat Support Executive'),('Email Process Executive'),('Freight Broker - Customer Support'),('Hindi Telecaller'),('International BPO Executive'),('International Call Center Executive'),('International Customer Representative'),('International Customer Support Executive'),('International Non-Voice Process Executive'),('International Voice Care Agent'),('International Voice Process Agent'),('International Voice Process Executive'),('Seller Support Executive'),('Semi Non-Voice Process Executive'),('Telecaller'),('Telecaller Inbound'),('Telecaller Outbound'),('Telecalling Assistant'),('Telecalling Executive'),('Telecalling Manager'),('Telecalling Supervisor'),('Telecalling Team Leader'),('Telephone Operator'),('Voice & Non-Voice Call Center Agent'),('Voice & Non-Voice Customer Support Executive'),('Voice Process Agent'),('Voice Process Executive')) v(t)
WHERE c.slug = 'customer-service' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 3) Sales / Business Development → sales
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Area Officer'),('Area Sales Officer'),('Associate Agency Development Manager'),('Associate Business Development Manager'),('Associate Relationship Manager'),('Automobile Sales Executive'),('Auto Part Sales Associate'),('Boutique Sales Executive'),('Branch Relationship Executive'),('Branch Sales Manager'),('Branch Sales Officer'),('Brand Promoter'),('Branding Sales Associate'),('Broadband Sales Team Leader'),('Business Advisor'),('Business Developer'),('Business Development Executive'),('Business Development Manager'),('Business Development Officer'),('Business Executive'),('Business Initiatives Executive'),('Business Initiatives Manager'),('Business Manager'),('Car Sales Executive'),('Car Sales Retail'),('Channel Sales Executive - Software'),('Channel Sales Executive (Software)'),('Client Relationship Manager'),('Construction Sales Executive'),('Consumer Durable Loan Sales Executive'),('Corporate Product Sales'),('Corporate Sales Executive'),('Corporate Tie-Ups'),('Counter Sales'),('Counter Sales Executive'),('Counter Sales Guy'),('Counter Salesman'),('Credit Card Sales Executive'),('Customer Sales Executive'),('Financial Service Sales Associate'),('FMCG Sales'),('FMCG Sales Team Leader'),('Franchise Manager'),('Holiday Consultant'),('In-Shop Sales Staff'),('Indoor Sales Executive'),('Inside Sales Executive'),('Insurance Advisor'),('Insurance Sales'),('Interior Showroom Sales Executive'),('International Lead Generation Executive'),('International Sales Executive'),('International Telesales Executive'),('Investment Counsellor'),('IT Sales Executive'),('Key Account Executive'),('Key Account Manager'),('Key Relationship Manager'),('Key Sales Manager'),('Lead Generation Executive'),('Loan Sales'),('Marketing Representative'),('Media Sales Executive'),('Medical Representative'),('Medical Sales'),('Mutual Fund Sales'),('Online Sales Executive'),('Outbound Sales Executive'),('Pre-Sales Executive'),('Product Advisor'),('Project Sales Executive'),('Promoter'),('Promotion Sales'),('Property Sales Executive'),('Real Estate Sales'),('Real Estate Telesales Executive'),('Regional Language Sales'),('Relationship Manager'),('Relationship Officer'),('Retail Sales Executive'),('Retail Sales Manager'),('Retail Sales Officer'),('Sales & Freight Forwarding Manager'),('Sales & Marketing Executive'),('Sales Coordinator / Executive'),('Sales Engineer'),('Sales Executive'),('Sales Manager'),('Sales Recruiter'),('Sales Representative'),('Sales Staff (In-Shop)'),('Sales Telecaller'),('Senior Field Sales Executive'),('Senior Field Sales Manager'),('Senior Field Sales Officer'),('Senior Field Sales Representative'),('Senior Telesales Executive'),('Showroom Sales'),('Showroom Sales Executive'),('SIM Card Sales'),('Store Sales Executive'),('Technical Sales Executive'),('Tour Package Sales Executive'),('Travel Sales Executive'),('Wholesale Salesman')) v(t)
WHERE c.slug = 'sales' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 4) Marketing → marketing
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Brand Manager'),('Brand Promoter'),('Branding Sales Associate'),('Content Marketing'),('Corporate Tie-Ups'),('Digital Marketing Assistant'),('Digital Marketing Executive'),('Digital Marketing Manager'),('E-Commerce Marketing Executive'),('E-Commerce Account Manager'),('E-Commerce Operations Executive'),('E-Commerce Sales Executive'),('Event Promoter'),('Freight Forwarder - Marketing'),('Marketing Executive'),('Marketing Field Executive'),('Marketing Head'),('Marketing Manager'),('Marketing Representative'),('Online Advertising'),('Online Brand Promoting'),('Online Community Manager'),('Online Marketing Executive'),('Online Marketing Strategist'),('Online Media'),('Product Marketing'),('Promoter'),('Promotion Sales'),('SEO Executive'),('Social Media Content Writer'),('Social Media Expert'),('Social Media Manager'),('Social Media Marketing'),('Social Media Marketing Executive')) v(t)
WHERE c.slug = 'marketing' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 5) Teacher / Tutor → teaching
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Art & Craft Teacher'),('Assistant Professor'),('Assistant Teacher'),('Biochemistry Teacher'),('Biology Teacher'),('Chemistry Teacher'),('Coding Teacher'),('College Teacher'),('Commerce Teacher'),('Dance Teacher'),('Economics Teacher'),('English Teacher'),('Fashion Design Faculty'),('Head Master'),('Head Mistress'),('Hindi Teacher'),('Hobby Teacher'),('Home Tutor'),('IELTS Teacher'),('Kannada Teacher'),('Language Teacher'),('Marathi Teacher'),('Maths Teacher'),('Microbiology Teacher'),('Music Teacher'),('Nursery Teacher'),('Physical Education Teacher'),('Physics Teacher'),('Pre-Primary Teacher'),('Preschool Teacher'),('Primary Teacher'),('Professor'),('PT Teacher'),('Radiology Teacher'),('School Teacher'),('Science Teacher'),('Secondary Teacher'),('Sports Teacher'),('SST Teacher'),('Tailoring Teacher'),('Teacher'),('Tuition Teacher'),('Tutor')) v(t)
WHERE c.slug = 'teaching' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 6) Accountant → accounting
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Accountant'),('Accountant (Articleship)'),('Accountant (Part-Time)'),('Accounts & Export Documentation Executive'),('Accounts Admin'),('Accounts & Finance Executive'),('Accounts Assistant'),('Accounts Associate'),('Accounts Deputy Manager'),('Accounts Executive'),('Accounts Head'),('Accounts Manager'),('Accounts Payable Executive'),('Articleship Accountant'),('Associate Financial Analyst'),('Audit / Account Assistant'),('Audit Assistant'),('Audit Executive'),('Audit Manager'),('Auditor'),('Chartered Accountant'),('Chartered Accountant (Articleship)'),('Chartered Financial Analyst'),('Cost Accountant'),('Credit Analyst'),('Credit Controller'),('Credit Officer'),('Finance / Accounts'),('Finance Executive'),('Financial Accountant'),('Junior Accountant'),('Payroll Executive'),('Senior Accountant'),('Senior Tax Consultant'),('Tax Assistant'),('Tax Consultant'),('Taxation Accountant'),('Tally Executive'),('Tally Operator'),('Tally Support Executive')) v(t)
WHERE c.slug = 'accounting' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 7) Receptionist → receptionist (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Dental Assistant / Receptionist'),('Front Desk Executive'),('Front Desk Receptionist'),('Front Office Receptionist'),('Hotel Receptionist'),('Receptionist'),('Receptionist Executive'),('Receptionist / Sales Executive'),('Salon Receptionist'),('Spa Receptionist')) v(t)
WHERE c.slug = 'receptionist' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 8) Retail / Counter Sales → retail-sales
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Apparel Sales Retail'),('Auto Part Sales Associate'),('Boutique Sales Executive'),('Chemist'),('Clothes Sales Retail'),('Counter Sales'),('Counter Sales Executive'),('Counter Sales Guy'),('Counter Salesman'),('Electronics Sales Retail'),('Eye Wear Sales Retail'),('Fashion Consultant'),('Food Chain Sales Retail'),('Footwear Sales Retail'),('Furniture Salesman'),('Garment Salesman'),('Home Appliances Sales Retail'),('In-Shop Sales Staff'),('Interior Showroom Sales Executive'),('Jewellery Salesman'),('Mobile Salesman'),('Pharmacy Counter Salesman'),('Product Advisor'),('Retail Executive'),('Retail Executives'),('Retail Pharmacist'),('Retail Sales Executive'),('Retail Sales Manager'),('Retail Sales Officer'),('Rice Salesman'),('Sales Staff (In-Shop)'),('Saree Salesman'),('Shop Assistant'),('Shop Keeper'),('Shop Manager'),('Shop Salesman'),('Shop Staff'),('Showroom Sales'),('Showroom Sales Executive'),('SIM Card Sales'),('Sports Salesman'),('Store Associate'),('Store Executive'),('Store Incharge'),('Store Manager'),('Store Officer'),('Store Sales Executive'),('Store Supervisor'),('Sweet Salesman'),('Textile Salesman'),('Wholesale Salesman')) v(t)
WHERE c.slug = 'retail-sales' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 9) Cashier → retail-sales
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Billing and TPA Executive'),('Cashier'),('Counter Billing Executive')) v(t)
WHERE c.slug = 'retail-sales' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 10) Recruiter / HR / Admin → hr-generalist
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Accounts Admin'),('Admin Executive'),('Admin Supervisor'),('Administrative Assistant'),('Assistant HR Manager'),('Assistant Manager - Learning & Development'),('Assistant Manager - Training / Training Executive'),('Assistant Support Admin'),('Assistant Telecalling Manager'),('Executive Assistant'),('Executive Secretary'),('Field Recruiter'),('HR Analyst'),('HR Assistant'),('HR Executive'),('HR Head'),('HR Manager'),('HR Officer'),('HR Operation Executive'),('HR Operations'),('HR Recruiter'),('HR / Admin'),('Human Resource Executive'),('Human Resource Generalist'),('Office Admin'),('Office Coordinator'),('Payroll Executive'),('Personal Assistant'),('Personal Secretary'),('Private Assistant'),('Private Secretary'),('Recruiter'),('Recruitment Associate'),('Sales Recruiter'),('Secretary'),('Senior HR Executive'),('Talent Manager'),('Technical Recruiter'),('Vendor Management')) v(t)
WHERE c.slug = 'hr-generalist' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 11) Graphic / Web Designer → design
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('2D Animator'),('2D / 3D Designer'),('3D Animator'),('3D Graphic Designer'),('3D Modeling Designer'),('Album Designer'),('Animator'),('Associate Graphic Designer'),('Caricature Artist'),('Computer Designer (Printing Press)'),('CorelDRAW Designer'),('Creative Designer'),('DTP Designer'),('DTP Executive'),('DTP Operator'),('Garment Graphic Designer'),('Graphic Designer'),('Graphic Design Trainer'),('Graphic Illustrator'),('Junior DTP Operator'),('Logo Designer'),('Photoshop Designer'),('Photoshop Specialist'),('Senior DTP Operator'),('Senior Graphic Designer'),('Wedding Album Designer'),('QA / Application Support Engineer'),('UI / UX Designer'),('UI/UX Designer'),('Web & Graphic Designer'),('Web Designer'),('Web Developer / UI-UX Designer')) v(t)
WHERE c.slug = 'design' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 12) Hardware / Network Engineer → network-systems
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Associate Hardware Engineer'),('Computer Hardware Engineer'),('Desktop Support Engineer'),('Desktop Support Engineer / Technician'),('Field Support Engineer'),('Hardware Engineer'),('IT Hardware Engineer'),('IT Technician / Network Technician'),('Mobile Hardware Engineer'),('Network Engineer'),('System Admin')) v(t)
WHERE c.slug = 'network-systems' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 13) Content Writer → content
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Academic Content Writer'),('Content Analyst'),('Content Developer'),('Content Editor'),('Content Manager'),('Content Marketing'),('Content Quality Analyst'),('Content Specialist'),('Content Writer'),('Content Writer & Editor'),('Editorial Assistant'),('English Writer'),('Hindi Content Writer'),('Hindi Content Writter'),('Medical Content Writer'),('Medical Writer'),('News Writter'),('Proof Reader'),('Senior Content Developer'),('Senior Content Editor'),('Senior Content Manager'),('Senior Content Writer'),('Social Media Content Writer'),('Technical Content Writer'),('Technical Writer')) v(t)
WHERE c.slug = 'content' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 14) Nurse / Compounder → nursing
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Healthcare Assistant'),('Home Care Nursing'),('Medical Staff'),('Nursing Superintendent'),('Nursing Supervisor'),('Office Compounder'),('Staff Nurse')) v(t)
WHERE c.slug = 'nursing' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 15) Field Sales → field-sales
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Area Officer'),('Area Sales Officer'),('Cluster Sales Officer'),('Field Collection Executive'),('Field Coordinator'),('Field Executive'),('Field Recruiter'),('Field Sales Coordinator'),('Field Sales Executive'),('Field Sales Manager'),('Field Sales Officer'),('Field Sales Representative'),('Field Sales Specialist'),('Field Supervisor'),('Field Verification Executive'),('FMCG Field Sales Executive'),('KYC Field Executive'),('Marketing Field Executive'),('Senior Field Sales Executive'),('Senior Field Sales Manager'),('Senior Field Sales Officer'),('Senior Field Sales Representative')) v(t)
WHERE c.slug = 'field-sales' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 16) Telesales / Telemarketing → telecalling
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('BPO Telesales'),('Credit Card Sales Executive'),('Hindi Telecaller'),('Inside Sales Executive'),('International Outbound Voice Executive'),('International Telesales Executive'),('Lead Generation Executive'),('Sales Telecaller'),('TeleMarketing'),('Telemarketing Executives'),('Telesales'),('Telesales Executive')) v(t)
WHERE c.slug = 'telecalling' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 17) Ward Boy → healthcare-support
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Hospital Ward Boy'),('Ward Boy')) v(t)
WHERE c.slug = 'healthcare-support' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 18) Lab Technician / Pharmacist → allied-health
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Blood Collection'),('Home Collection Coordinator'),('Junior Chemist'),('Lab Assistant'),('Lab Chemist'),('Lab Technician'),('Medical Lab Technician'),('Pathology Lab Technician'),('Phlebotomist'),('Phlebotomist - Home Collection'),('QC Chemist'),('Senior Chemist'),('Senior Lab Technician'),('X-Ray Technician'),('Chemist'),('Pharmaceutical Chemist'),('Pharmacist'),('Pharmacist Assistant'),('Pharmacist Helper'),('Pharmacy Counter Salesman'),('Registered Pharmacist'),('Retail Pharmacist')) v(t)
WHERE c.slug = 'allied-health' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 19) Warehouse → warehouse (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Fulfillment Centre Supervisor'),('Hub Incharge'),('Hub Supervisor'),('Inventory Executive'),('Inventory Manager'),('Lastmile Operation Executive'),('Loader'),('Loader / Unloader'),('Packaging Boy'),('Packing Staff'),('Picker'),('Picker / Loader'),('Picker / Packer'),('Sorting Associate'),('Station Associate'),('Stock Manager'),('Store Helper'),('Store Keeper'),('Warehouse Assistant'),('Warehouse Executive'),('Warehouse Incharge'),('Warehouse Manager'),('Warehouse Supervisor')) v(t)
WHERE c.slug = 'warehouse' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 20) Manufacturing → manufacturing
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Chemist - Production'),('CNC Lathe Machine Operator'),('CNC Machine Operator'),('Construction Labour'),('Factory Helper'),('Factory Helper (Male)'),('Factory Labour'),('Factory Supervisor'),('Factory Worker'),('Furniture Factory Supervisor'),('Junior Machine Operator'),('Lathe Machine Operator'),('Light Machine Operator'),('Machine Maintenance Officer'),('Machine Maintenance Supervisor'),('Machine Operator'),('Machine Supervisor'),('Machinist'),('Manufacturing Site Supervisor'),('Production Manager'),('Senior Machine Operator'),('Tool and Die Maker'),('Turner'),('VMC Machine Operator'),('Worker General')) v(t)
WHERE c.slug = 'manufacturing' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 21) Delivery → transportation
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('ATM Cash Loader'),('Bike Rider'),('Courier Delivery'),('Delivery Boy'),('Delivery Executive'),('Delivery Head'),('Delivery Manager'),('Food Delivery'),('Helper / Delivery'),('Item Delivery'),('Milk Delivery'),('Pickup Boy')) v(t)
WHERE c.slug = 'transportation' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 22) Beautician → beautician
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Beautician'),('Beauty Advisor'),('Beauty Consultant'),('Beauty Director'),('Beauty Therapist'),('Hair Cutting Executive'),('Hair Stylist'),('Hairdresser'),('Junior Beautician'),('Makeup Artist'),('Nail Art Technician'),('Senior Beautician'),('Stylist'),('Unisex Hairdresser')) v(t)
WHERE c.slug = 'beautician' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 23) Architect / Interior Designer → architecture-interior (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('2D / 3D Architect'),('Architect'),('Assistant Architect'),('Civil Draughtsman'),('Diploma / Degree Architect'),('Draftsman Architect'),('Draughtsman Architect'),('Junior Architect'),('Senior Architect'),('2D / 3D Interior Designer'),('AutoCAD Designer'),('Interior Designer'),('Interior Draftsman'),('Interior Showroom Sales Executive'),('Interior Site Supervisor'),('Modular Kitchen Designer')) v(t)
WHERE c.slug = 'architecture-interior' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 24) Cook / Chef → catering
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Assistant Cook'),('Bakery Chef'),('Barista'),('Bengali Chef'),('Biryani Cook'),('Bread and Donut Chef'),('Brew Master'),('Bulk Kitchen Chef'),('Cake Maker'),('Chaat Cook'),('Chef'),('Chief Cook'),('Chinese Cook'),('Commi 1'),('Commi 2'),('Commi 3'),('Continental Cook'),('Cook'),('Fast Food Cook'),('Head Cook'),('Indian and Tandoor Cook'),('Indian Cook'),('Mughlai Cook'),('North Indian Cook'),('Pastry Cook'),('Pizza Maker'),('Roti Maker'),('Senior Cook'),('South Indian Cook')) v(t)
WHERE c.slug = 'catering' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 25) Housekeeping → housekeeping (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Cleaner'),('Clinic Helper'),('Dish Washer'),('Gardener'),('Hotel Cleaner'),('House Cleaner'),('House Keeping Staff'),('Housekeeping Associate'),('Housekeeping Attendant'),('Housekeeping Executive'),('Housekeeping Helper'),('Housekeeping Manager'),('Housekeeping Officer'),('Housekeeping Room Attendant'),('Housekeeping Supervisor'),('Housekeeping Team Leader'),('Janitor'),('Laundry Helper'),('Maid'),('Pantry Boy'),('Sweeper')) v(t)
WHERE c.slug = 'housekeeping' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 26) Security Guard → security-service
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Bouncer'),('Gunman'),('House Watchman'),('Security Guard'),('Security Guard (Night Shift)'),('Security Guard (Part-Time)'),('Security Guard Supervisor'),('Security Officer'),('Security Personnel'),('Security Staff'),('Security Supervisor'),('Warden'),('Watchman')) v(t)
WHERE c.slug = 'security-service' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 27) Trainer → hr-training
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Aptitude Trainer'),('Assistant Manager - Learning & Development'),('Assistant Manager - Training / Training Executive'),('Coach'),('Corporate Trainer'),('Dance Trainer'),('Fitness Trainer'),('Graphic Design Trainer'),('Gym Trainer'),('Junior Trainer'),('Senior Trainer'),('Soft Skills Trainer'),('Trainer'),('Voice & Accent Trainer'),('Yoga Trainer')) v(t)
WHERE c.slug = 'hr-training' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 28) Waiter / Steward → hospitality
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Restaurant Captain'),('Restaurant Waiter'),('Steward'),('Waiter')) v(t)
WHERE c.slug = 'hospitality' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 29) Event Management → event-management (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Event Assistant'),('Event Coordinator'),('Event Designer'),('Event Manager'),('Event Organizer'),('Event Promoter'),('Wedding Assistant')) v(t)
WHERE c.slug = 'event-management' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 30) Legal → legal (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Advocate'),('Associate Advocate'),('Associate Lawyer'),('Corporate Lawyer'),('In-House Advocate'),('Junior Advocate'),('Junior Lawyer'),('Law Officer'),('Lawyer'),('Legal Advisor'),('Legal Assistant'),('Legal Associate'),('Legal Consultant'),('Legal Executive'),('Legal Head'),('Legal Manager'),('Legal Officer'),('Para Legal'),('Public Prosecutor')) v(t)
WHERE c.slug = 'legal' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 31) Driver → transportation
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Auto Driver'),('Cab Driver'),('Company Driver'),('Driver'),('Heavy Driver'),('Light Driver'),('Ola / Uber Driver'),('Personal Driver'),('Private Company Driver'),('Tempo Driver'),('Truck Driver'),('Vehicle Driver'),('BOPT Driver'),('Bus Driver'),('Forklift Driver'),('Freight Driver')) v(t)
WHERE c.slug = 'transportation' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 32) Carpenter → carpentry (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Carpenter'),('Carpenter Helper'),('Frame Maker'),('Furniture Carpenter'),('Furniture Fitter'),('Kitchen Carpenter'),('Modular Carpenter'),('Repair Carpenter'),('Sofa Carpenter'),('Wooden Polisher'),('Woodworks Mechanic')) v(t)
WHERE c.slug = 'carpentry' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 33) Plumber → plumbing (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('GI / Hose Pipe Plumber'),('Pipeline Plumber'),('Plumber'),('Plumber Fitter'),('Plumber General'),('Plumber Maintenance'),('Pumps - Dual System Plumber')) v(t)
WHERE c.slug = 'plumbing' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 34) Mechanic → automobile-mechanic (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('2-Wheeler Mechanic'),('4-Wheeler Mechanic'),('After Sales Service In-Charge'),('Automobile Electric Mechanic'),('Automobile Fitter'),('Bike Mechanic'),('Car Mechanic'),('Commercial Vehicle Mechanic'),('Denting / Painting Mechanic'),('Electrical Car Mechanic'),('Engine Mechanic'),('Fabrication Mechanic'),('General Mechanic'),('LMV Mechanic'),('Mechanic Motor Vehicle'),('Wheel Service Mechanic')) v(t)
WHERE c.slug = 'automobile-mechanic' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 35) Labour / Helper → labour-helper (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Construction Labour'),('Fabrication Labour'),('Factory Labour'),('Labour'),('Labour Supervisor'),('Pipeline Labourer'),('Worker General'),('Carpenter Helper'),('Clinic Helper'),('Factory Helper'),('Factory Helper (Male)'),('Helper'),('Helper / Delivery'),('Housekeeping Helper'),('Kitchen Helper'),('Laundry Helper'),('Packaging Boy'),('Pantry Boy'),('Petrol Pump Helper'),('Pharmacist Helper'),('Store Helper'),('Technician Helper')) v(t)
WHERE c.slug = 'labour-helper' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 36) Fashion Designer → fashion-design
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Fashion Designer'),('Fashion Merchandiser'),('Garment Graphic Designer'),('Tailor')) v(t)
WHERE c.slug = 'fashion-design' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 37) Technician → field-technician (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('DTH Technician'),('Electronics Technician'),('General Technician'),('GPS Tracker Technician'),('Home Appliances Technician'),('ITI Technician'),('Lift / Elevator Technician'),('Maintenance Technician'),('Multi-Skilled Technician (MST)'),('Multiproduct Technician'),('Repair Technician'),('RO Water Filter Technician'),('Technician'),('Technician Helper'),('Technician Mechatronics'),('TV Technician'),('Desktop Support Engineer / Technician'),('Field Support Engineer'),('Service Engineer'),('Technical Assistant'),('Technical Supervisor')) v(t)
WHERE c.slug = 'field-technician' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 38) Refrigerator & AC Technician → ac-refrigeration-technician (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('AC Technician'),('HVAC Technician'),('RAC Technician'),('Refrigerator Technician'),('Washing Machine Technician')) v(t)
WHERE c.slug = 'ac-refrigeration-technician' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 39) Electrician → electrical
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Commercial Wireman'),('Construction Electrician'),('Electrician'),('Fire Alarm Technician'),('High Tension Wireman'),('Household Wireman'),('ITI Electrician'),('Line Man'),('Low Tension Wireman')) v(t)
WHERE c.slug = 'electrical' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 40) Digital Marketing → digital-marketing
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Content Marketing'),('Digital Marketing Assistant'),('Digital Marketing Executive'),('Digital Marketing Manager'),('E-Commerce Account Manager'),('E-Commerce Marketing Executive'),('E-Commerce Operations Executive'),('E-Commerce Sales Executive'),('Online Advertising'),('Online Brand Promoting'),('Online Community Manager'),('Online Marketing Executive'),('Online Marketing Strategist'),('Online Media'),('SEO Executive'),('Social Media Content Writer'),('Social Media Expert'),('Social Media Manager'),('Social Media Marketing'),('Social Media Marketing Executive')) v(t)
WHERE c.slug = 'digital-marketing' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 41) Video Editor → audio-visual
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Motion Designer'),('Motion Graphic Designer'),('Photo Editor'),('Video Editor'),('Videographer'),('Wedding Album Designer')) v(t)
WHERE c.slug = 'audio-visual' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 42) Painter → painting (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Denting / Painting Mechanic'),('Exterior Surface Painter'),('Floor Painter'),('Industrial Painter'),('Interior Surface Painter'),('Machinery Painter'),('Painter'),('Stencil Painter'),('Surface Painter'),('Texture Painter')) v(t)
WHERE c.slug = 'painting' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 43) Peon → peon-office-boy (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Field Boy'),('Office Boy'),('Office Boy (Part-Time)'),('Pantry Boy'),('Peon')) v(t)
WHERE c.slug = 'peon-office-boy' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 44) Spa → beautician (Beautician & Spa)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Aromatherapy Specialist'),('Ayurveda Therapist'),('Baby Care'),('Body Massage Therapist'),('Body Treatment Specialist'),('Hydrotherapy Technician'),('Laser Hair Removal Technician'),('Massage Therapist Specialist'),('Reflexology Specialist'),('Skin Cosmetic Treatment Assistant'),('Spa Attendant'),('Spa Coordinator'),('Spa Manager'),('Spa Receptionist'),('Spa Therapist'),('Spa Trainer'),('Wellness Therapist')) v(t)
WHERE c.slug = 'beautician' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 45) IT / Software / Data Analyst → software-development
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Android Developer / Application Developer'),('Backend Developer / Backend Engineer'),('BI Developer / Business Intelligence Engineer'),('CRM Technical Consultant (Junior)'),('Frontend Developer (Angular / React)'),('QA / Application Support Engineer'),('Software Developer / Application Developer'),('Web Developer / UI-UX Designer'),('Business Analyst'),('Data Analyst / Business Analyst Intern'),('Data Scientist / Data Science Intern'),('Business Intelligence Manager'),('IT Professional'),('System Admin'),('Network Engineer'),('IT Hardware Engineer'),('Associate Hardware Engineer'),('Computer Hardware Engineer'),('Desktop Support Engineer'),('Desktop Support Engineer / Technician'),('Mobile Hardware Engineer'),('IT Technician / Network Technician'),('Cyber Security Consultant (Entry-Level)')) v(t)
WHERE c.slug = 'software-development' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 46) Logistics / Freight / Import Export → freight-import-export (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Air Freight Manager'),('Cargo Freight Executive'),('Export Coordinator'),('Freight Broker'),('Freight Broker - Customer Support'),('Freight Driver'),('Freight Executive'),('Freight Forwarder'),('Freight Forwarder - Marketing'),('Freight Forwarding Executive'),('Freight Manager'),('Import Export Executive'),('Import Export Freight Forwarding Executive'),('Import Freight Forwarding Executive'),('Logistics Freight Forwarder'),('Logistics Manager'),('Logistics Supervisor'),('Pricing Executive - Freight Forwarding'),('Sales & Freight Forwarding Manager'),('Sea Freight Manager'),('Shipping Freight Assistant Manager'),('Transport Coordinator'),('Transport Manager'),('Transport Supervisor')) v(t)
WHERE c.slug = 'freight-import-export' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 47) Hospitality / Front Office / Restaurant Ops → hospitality
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Café Manager'),('Café Staff'),('Center Manager'),('Floor Incharge'),('Floor Manager'),('Food and Beverage Manager'),('Front Office Manager'),('Hotel Receptionist'),('Hotel Sales Manager'),('Mall Manager'),('Restaurant Manager')) v(t)
WHERE c.slug = 'hospitality' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 48) Healthcare Support / Clinic / Dental → healthcare-support
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Clinic Assistant'),('Clinic Assistant Veterinary'),('Clinic Treatment Assistant'),('Dental Assistant'),('Dental Assistant / Receptionist'),('Dental Chairside Assistant'),('Healthcare Assistant'),('Hospital Assistant'),('Medical Staff'),('Patient Care'),('Home Care Nursing')) v(t)
WHERE c.slug = 'healthcare-support' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 49) Quality / QA / Compliance → quality-compliance (new)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Audit Executive'),('Audit Manager'),('Auditor'),('Call Quality Analyst'),('Chemist - Quality Control'),('Compliance Executive'),('Content Quality Analyst'),('QC Chemist'),('Quality Analyst'),('Quality Assurance Executive'),('Quality Auditor'),('Quality Consultant'),('Quality Control Engineer'),('Quality Control Manager'),('Quality Inspector'),('Quality Manager'),('Quality Verifiers')) v(t)
WHERE c.slug = 'quality-compliance' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 50) Operations / Management → operations
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Assistant Manager'),('Assistant Operations Manager'),('Back Office Manager'),('Branch Sales Manager'),('Business Operations Manager'),('Center Manager'),('Cluster Manager'),('Delivery Head'),('Delivery Manager'),('Ecommerce Operations Executive'),('Floor Manager'),('Front Office Manager'),('Hub Incharge'),('Hub Supervisor'),('Inventory Manager'),('Lastmile Operation Executive'),('Mall Manager'),('Operation Executive'),('Operation Manager'),('Operations Assistant'),('Operations Associate'),('Petrol Pump Manager'),('Production Manager'),('Property Manager'),('Restaurant Manager'),('Senior Delivery Manager'),('Stock Manager'),('Store Manager'),('Transport Manager'),('Warehouse Manager')) v(t)
WHERE c.slug = 'operations' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));

-- Bucket 51) Miscellaneous / Review Bucket → operations (catch-all; most dedupe elsewhere)
INSERT INTO public.job_roles (category_id, title_en) SELECT DISTINCT c.id, v.t FROM public.job_categories c
CROSS JOIN (VALUES ('Academic Counsellor'),('Admission Counsellor'),('After Sales Service In-Charge'),('Assistant Manager'),('Assistant Managing Director'),('ATM Cash Loader'),('Banking Assistant'),('Blood Collection'),('BOPT Driver'),('Branch Relationship Executive'),('Career Counsellor'),('Center Manager'),('Chemist - Quality Control'),('Clinic Assistant Veterinary'),('Cluster Control Executive'),('Cluster Manager'),('Coach'),('Collection Executive'),('Collection Manager'),('Commercial Vehicle Mechanic'),('Compliance Executive'),('CSR Manager'),('Cyber Security Consultant (Entry-Level)'),('Delivery Head'),('Dispatch Executive'),('Dispatcher'),('Education Counsellor'),('Executive Secretary'),('Export Coordinator'),('Fire Officer'),('Floor Incharge'),('Food and Beverage Manager'),('Front Office / Sales Executive'),('Ground Coordinator'),('Holiday Consultant'),('Hospital Assistant'),('Immigration Consultant'),('Inventory Manager'),('Investment Counsellor'),('KYC Field Executive'),('Lastmile Operation Executive'),('Librarian'),('Library Assistant'),('Mall Manager'),('Nursing Superintendent'),('Nursing Supervisor'),('Office Compounder'),('Operation Manager'),('Patient Care'),('Petrol Pump Manager'),('Principle'),('Private Secretary'),('Product Marketing'),('Property Manager'),('Purchase Executive'),('Purchase Manager'),('Quantity Surveyor'),('Receptionist / Sales Executive'),('Registered Pharmacist'),('School Coordinator'),('School Counsellor'),('Senior Counsellor'),('Senior Delivery Manager'),('Senior Subject Matter Expert'),('Service Advisor'),('Service Engineer'),('Shop Keeper'),('Shop Manager'),('Station Associate'),('Store Incharge'),('Store Officer'),('Stylist'),('Talent Manager'),('Technical Assistant'),('Technical Supervisor'),('Telephone Operator'),('Transport Coordinator'),('Transport Supervisor'),('Travel Consultant'),('Travel Counsellor'),('Vendor Management'),('Vet Assistant'),('Warden')) v(t)
WHERE c.slug = 'operations' AND NOT EXISTS (SELECT 1 FROM public.job_roles r WHERE lower(r.title_en) = lower(v.t));
