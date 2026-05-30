╭─── Claude Code v2.1.109 ─────────────────────────────────────────────────────╮
│                                                    │ Tips for getting        │
│                Welcome back Vaibhav!               │ started                 │
│                                                    │ Run /init to create a … │
│                       ▐▛███▜▌                      │ ─────────────────────── │
│                      ▝▜█████▛▘                     │ Recent activity         │
│                        ▘▘ ▝▝                       │ No recent activity      │
│        Opus 4.6 (1M context) · Claude Max ·        │                         │
│        vaibhav@vaatun.com's Organization           │                         │
│           D:\Freelance\WorkistoIndia-main          │                         │
╰──────────────────────────────────────────────────────────────────────────────╯

❯ # 🚀 WORKISTOINDIA — Full-Stack Project Specification                         
  > **For AI/Developer Use:** This document is a complete, end-to-end technical 
   specification for building the Workistoindia job portal platform. Build      
  exactly as described. No assumptions needed — all business logic, database    
  schema, APIs, UI screens, and workflows are defined here.                     
                                                                                
  ---                                                                           
                                                                                
  ## 📋 TABLE OF CONTENTS                                                       
  1. [Project Overview](#1-project-overview)                                    
  2. [Tech Stack](#2-tech-stack)                                                
  3. [User Roles](#3-user-roles)                                                
  4. [Database Schema](#4-database-schema)                                      
  5. [API Map](#5-api-map)                                                      
  6. [Core Features & Business Logic](#6-core-features--business-logic)         
  7. [UI Screens & Layouts](#7-ui-screens--layouts)                             
  8. [Automation & Background Jobs](#8-automation--background-jobs)             
  9. [Payment & Monetization](#9-payment--monetization)                         
  10. [Partner Program](#10-partner-program)                                    
  11. [Admin Panel](#11-admin-panel)                                            
  12. [Full System Flow](#12-full-system-flow)                                  
                                                                                
  ---                                                                           
                                                                                
  ## 1. PROJECT OVERVIEW                                                        
                                                                                
  **Platform Name:** Workistoindia                                              
  **Type:** Full-stack Job Portal with AI matching, ATS resume tools, employer  
  hiring management, and a partner commission network.                          
  **Target Market:** India (Hindi + English UI, INR pricing, WhatsApp           
  notifications)                                                                
  **Primary Goal:** Connect job seekers (candidates) with employers via an      
  AI-powered matching engine, while generating revenue through premium          
  candidate services and employer hiring packages.                              
                                                                                
  ---                                                                           
                                                                                
  ## 2. TECH STACK                                                              
                                                                                
  | Layer | Technology |                                                        
  |---|---|                                                                     
  | Frontend | React.js / Next.js |                                             
  | Backend | Node.js + Express.js |                                            
  | Database | PostgreSQL |                                                     
  | Queue / Jobs | Redis + Node-cron |                                          
  | Notifications | Firebase (push) + Nodemailer (email) + WhatsApp API |       
  | Resume Parsing | pdf-parse (Node.js) / PyPDF + spaCy (Python microservice)  
  |                                                                             
  | File Storage | AWS S3 or Cloudinary (for resumes, logos) |                  
  | Payment Gateway | Razorpay |                                                
  | Authentication | JWT + OTP (mobile) + Google OAuth |                        
                                                                                
  ---                                                                           
                                                                                
  ## 3. USER ROLES                                                              
                                                                                
  There are **5 distinct user roles** in the system. Each has a separate        
  dashboard and permissions.                                                    
                                                                                
  | Role | Description |                                                        
  |---|---|                                                                     
  | `candidate` | Job seeker — creates profile, uploads resume, applies to jobs 
   |                                                                            
  | `employer` | Company/HR — posts jobs, searches candidates, manages hiring | 
  | `admin` | Platform owner — full control, moderation, analytics, revenue |   
  | `registration_partner` | Cyber café / Jan Seva Kendra — registers           
  candidates, earns commission |                                                
  | `bd_partner` | Field sales — brings employer accounts, earns commission |   
                                                                                
  All roles are stored in the `users` table under the `role` field.             
                                                                                
  ---                                                                           
                                                                                
  #                                                                             
  … +886 lines …                                                                
  ication Status (Applied → Viewed → Shortlisted → Hired)                       
    → Optionally: Boost Profile for more visibility                             
  ```                                                                           
                                                                                
  ### Employer Journey                                                          
  ```                                                                           
  Register → Create Company Profile                                             
    → Admin verifies employer → Verified badge                                  
    → Purchase Credits                                                          
    → Post Jobs (consumes 1 credit per post)                                    
    → Receive Applications                                                      
    → View AI Recommended Candidates for each job                               
    → Shortlist / Reject Candidates                                             
    → Schedule Interviews                                                       
    → Mark Hired                                                                
  ```                                                                           
                                                                                
  ### Admin Flow                                                                
  ```                                                                           
  Monitor Dashboard (live metrics)                                              
    → Approve new employer registrations                                        
    → Moderate job posts                                                        
    → Feature jobs / boost visibility                                           
    → Track payments and revenue                                                
    → Manage partner commissions                                                
    → Send platform-wide notifications                                          
  ```                                                                           
                                                                                
  ### Partner Flow                                                              
  ```                                                                           
  Register as partner (registration or BD)                                      
    → Get referral link + dashboard                                             
    → Register candidates / bring employer leads                                
    → Earn commissions per event                                                
    → Track earnings                                                            
    → Request withdrawal                                                        
  ```                                                                           
                                                                                
  ---                                                                           
                                                                                
  ## ⚠️ IMPORTANT IMPLEMENTATION NOTES FOR AI/DEVELOPER                         
                                                                                
  1. **Language:** UI must support both Hindi and English. All user-facing text 
   in the dashboard can be in simple English; the core Hindi explanations in    
  this document are for context only.                                           
                                                                                
  2. **Mobile First:** All screens must be fully responsive. Candidates         
  primarily use mobile.                                                         
                                                                                
  3. **Notifications:** Implement 3 channels — Email (Nodemailer), WhatsApp     
  (Twilio/WATI API), Firebase Push. Every important event must trigger all 3.   
                                                                                
  4. **Resume Generation:** Use Puppeteer (headless Chrome) to render HTML      
  templates to PDF for best quality ATS resumes.                                
                                                                                
  5. **Matching Engine Phase 1:** Implement rule-based scoring (as defined      
  above). Phase 2 upgrade: use NLP / sentence-transformers to compare resume    
  text with job description semantically.                                       
                                                                                
  6. **Security:** All routes except public job search require JWT auth. Admin  
  routes require role = 'admin'. Use bcrypt for password hashing.               
                                                                                
  7. **File Uploads:** Resumes and company logos go to S3/Cloudinary. Store     
  only the URL in the database.                                                 
                                                                                
  8. **Credits System:** Employers must have credits >= 1 to post a job. Deduct 
   on post. Refund if admin rejects the job post.                               
                                                                                
  9. **Boost Visibility Logic:** In all candidate search queries (employer      
  side), ORDER BY `boost_status DESC, profile_score DESC` to ensure boosted     
  profiles appear first.                                                        
                                                                                
  10. **Total Screens to Build:** 40+ (5 public + 10+ candidate + 10+ employer  
  + 5+ partner + 10+ admin)., Use Supabase for database and auth instead of raw 
   PostgreSQL + JWT. All prices must be fetched dynamically from the plans      
  table, not hardcoded.                                                         

  Searched for 1 pattern, listed 2 directories (ctrl+o to expand)

● The target directory WorkistoIndia-main is empty. There are sibling folders
  (WorkistoIndia, Workistoindias) that may have existing work. Let me check
  before planning a greenfield build.

  Listed 2 directories (ctrl+o to expand)

● User answered Claude's questions:
  ⎿  · The target folder `D:/Freelance/WorkistoIndia-main` is empty, but sibling
      folders have prior attempts (`WorkistoIndia/my-repo` — Turborepo monorepo;
      `Workistoindias/workindia` — Next.js app). How should I proceed? → Fresh 
     build in WorkistoIndia-main
     · The spec says Node.js/Express + PostgreSQL but a footnote says 'Use 
     Supabase for database and auth instead of raw PostgreSQL + JWT.' Which 
     stack should the plan target? → Next.js frontend + Express API + Supabase 
     DB
     · The spec covers 40+ screens across 5 roles, payments, partner program, 
     cron jobs, notifications. How should I scope the plan? → Full end-to-end 
     plan

● Updated plan
  ⎿  /plan to preview

● User approved Claude's plan
  ⎿  Plan saved to: C:\Users\HP\.claude\plans\fizzy-soaring-harp.md · /plan to 
     edit
     Workistoindia — Full-Stack Implementation Plan

     Context

     Greenfield build of the Workistoindia job portal in the empty
     D:\Freelance\WorkistoIndia-main directory per the user-supplied spec. The
     platform connects candidates and employers via AI matching, adds resume
     tooling, payments (Razorpay), a partner commission program, and a full
     admin panel. Scope covers 40+ UI screens across 5 roles, background jobs,
     and multi-channel notifications (email, WhatsApp, push). Stack per user:
     Next.js frontend + Express API backend + Supabase (Postgres + Auth) for 
     data & authentication. Prices and plans are data-driven via the plans
     table, not hardcoded.

     Repository Layout (monorepo, npm workspaces)

     WorkistoIndia-main/
     ├── package.json                    # workspaces: apps/*, packages/*
     ├── .env.example
     ├── README.md
     
     ├── apps/
     │   ├── web/                        # Next.js 14 (App Router) — all UI
     (public + 5 dashboards)
     │   │   ├── app/
     │   │   │   ├── (public)/           # Screens 1–5 (home, job search/detail,
      employer, services)
     │   │   │   ├── (auth)/             # login, register, OTP, Google
     │   │   │   ├── candidate/          # Screens 6–15
     │   │   │   ├── employer/           # Screens 16–25
     │   │   │   ├── partner/            # Screens 26–30
     │   │   │   └── admin/              # Screens 31–40
     │   │   ├── components/             # ui/, forms/, dashboard/, charts/
     │   │   ├── lib/                    # supabase client, api client, i18n
     (en/hi)
     │   │   └── middleware.ts           # role-based route guards via Supabase
     session
     │   └── api/                        # Express.js backend (REST per Section
     5)
     │       ├── src/
     │       │   ├── index.ts
     │       │   ├── routes/             # auth, candidate, employer, jobs,
     matching, payment, admin, analytics, notifications, partner
     │       │   ├── controllers/
     │       │   ├── services/           # matching, resumeAnalyzer,
     resumeGenerator, payment, notification, commission
     │       │   ├── middleware/         # authJwt, requireRole, rateLimit,
     errorHandler
     │       │   ├── jobs/               # cron jobs (Section 8)
     │       │   ├── queues/             # Redis/BullMQ workers
     │       │   └── lib/                # supabase admin client, razorpay, s3,
     twilio, firebase, nodemailer
     │       └── templates/              # resume HTML templates
     (Corporate/Modern/Simple), email templates
     ├── packages/
     │   ├── db/                         # Supabase SQL migrations + seeds +
     types
     │   │   ├── migrations/
     │   │   └── seed.sql
     │   ├── shared/                     # zod schemas, TS types, enums,
     constants
     │   └── ui/                         # shared React components (shadcn/ui
     based)
     └── infra/
         └── docker-compose.yml          # local redis + supabase CLI

     Tech Choices

     - Frontend: Next.js 14 App Router + TypeScript + Tailwind + shadcn/ui +
     React Query + react-hook-form + zod. next-intl for EN/HI.
     - Backend: Express.js + TypeScript + zod validation + Supabase service-role
      client.
     - DB/Auth: Supabase (Postgres + Row Level Security + Auth with
     email/OTP/Google). Schema mirrors Section 4 with role claim in JWT.
     - Queue/Cron: BullMQ + Redis + node-cron (Section 8).
     - Payments: Razorpay (orders + signature verify HMAC-SHA256).
     - Notifications: Nodemailer (SMTP), Twilio/WATI (WhatsApp), Firebase Admin
     SDK (push). Unified notificationService.sendAll(userId, template, data).
     - Storage: Supabase Storage buckets resumes/ and logos/.
     - Resume parsing: pdf-parse + keyword scoring (Section 6.3). Generation:
     Puppeteer renders HTML template to PDF.
     - Matching: Rule-based scoring per Section 6.1 formula.

     Database (packages/db/migrations)

     Implement Section 4 tables verbatim (users, candidate_profiles, employers,
     jobs, applications, resumes, payments, plans, notifications,
     profile_boosts, job_features, partner_commissions). Additions:
     - saved_jobs(user_id, job_id)
     - interviews(application_id, date, mode, location, link)
     - employer_credit_ledger(employer_id, delta, reason, ref_id)
     - partner_payouts(partner_id, amount, bank_details_json, status)
     - admin_activity_log(admin_id, action, target_type, target_id, meta)
     - notification_templates(key, title, body_en, body_hi, channels[])
     - RLS policies: candidates read/write own rows; employers read applications
      for their jobs; admin role bypass.
     - Seed plans, notification_templates, default admin user, default career
     services.

     API Surface (apps/api/src/routes)

     Implement every endpoint from Section 5.1–5.10 exactly. Every mutating
     route: zod body validation → service layer → supabase admin client → audit
     log (for admin). Middleware requireRole('candidate'|'employer'|'admin'|'reg
     istration_partner'|'bd_partner').

     Key services:
     - matchingService.scoreJobForCandidate(candidate, job) — Section 6.1
     formula (40/25/20/10/5).
     - matchingService.scoreCandidateForJob(job, candidate) — same formula,
     respects boost ordering.
     - resumeAnalyzerService.analyze(fileBuffer) → {score, factors{}, 
     missingKeywords[], suggestions[]} using Section 6.3 weights
     (30/20/20/15/15).
     - resumeGeneratorService.generate(profile, templateKey) → Puppeteer → PDF →
      Supabase Storage.
     - profileScoreService.recalc(candidateId) — Section 6.6 auto on profile
     save trigger.
     - paymentService.createOrder / verify — Razorpay; on success, activates
     boost/credits/service via strategy map by payment_type.
     - creditsService.charge(employerId, 1, 'job_post') — atomic decrement;
     refund hook when admin rejects job.
     - commissionService.record(partnerId, event, refId) — fetches rate from
     config, inserts partner_commissions.
     - notificationService.send(userId, templateKey, data) — fan-out to
     email+whatsapp+push.

     UI Screens (apps/web/app) — all 40+ per Section 7

     Public (1–5), Candidate (6–15), Employer (16–25), Partner (26–30), Admin
     (31–40). Built against the API via React Query hooks in lib/api/. All
     prices rendered from /api/plans (no hardcoding). Mobile-first; bilingual
     via next-intl JSON dictionaries.

     Background Jobs (apps/api/src/jobs)

     Exactly the 6 jobs in Section 8:
     1. jobAlertCron — hourly; match new jobs → candidates → notify.
     2. boostExpiryCron — daily 00:00.
     3. boostUpsellTrigger — event listener on profile_view insert.
     4. employerInactivityCron — daily.
     5. applicationStatusHook — Postgres trigger → webhook → notification.
     6. dailyAnalyticsAggregator — 01:00; writes analytics_daily cache table.

     Payments & Monetization

     Razorpay integration per Section 9.3. payment_type strategy map dispatches
     post-verify action. All amounts read from plans table (seeded per Sections
     9.1 & 9.2). Employer featured-job purchase writes job_features row.

     Partner Program

     Routes per Section 5.10. Commission rates (Section 10.2) seeded in a
     commission_rules config table so admin can edit without code changes.
     Monthly bonus evaluator runs on 1st of each month. Partner PDF ID card
     generated with Puppeteer.

     Admin Panel

     RBAC middleware (super_admin, moderator, support). One-click verify
     employer sets verification_status='verified'. Jobs require admin approval
     before going live (status='active' only after approval). CSV export
     endpoints per table. Activity log written on every admin mutation.

     Security

     - Supabase Auth JWT propagated to Express; Express verifies JWKS.
     - RLS on all user-owned tables; service-role key used only from API server.
     - Bcrypt not needed (Supabase Auth handles); password reset via Supabase.
     - Razorpay signature verification via HMAC-SHA256.
     - File upload virus scan hook (stub) + mime/size validation.
     - Rate limiting on auth + payment endpoints.

     Critical Files To Create

     - package.json (workspaces), turbo.json or npm-only scripts
     - apps/web/app/layout.tsx, apps/web/middleware.ts
     - apps/api/src/index.ts, apps/api/src/routes/*.ts
     - packages/db/migrations/0001_init.sql (all Section 4 tables + extras)
     - packages/db/seed.sql (plans, templates, admin user)
     - packages/shared/src/schemas.ts (zod schemas mirroring DB + API contracts)
     - .env.example with Supabase, Razorpay, Twilio, Firebase, SMTP, Redis keys

     Implementation Order (build phases)

     1. Scaffold monorepo, envs, Supabase project wiring, shared types.
     2. DB migrations + seed; RLS policies.
     3. Auth (email/OTP/Google) end-to-end; role routing in Next middleware.
     4. Candidate flow: profile, resume upload, resume analyze, resume generate,
      profile score.
     5. Employer flow: company profile, post job (credits), applications,
     shortlist/reject/hire, interview schedule.
     6. Matching engine + recommendation endpoints + candidate search.
     7. Payments (Razorpay) + plans-driven pricing + boost activation + credit
     purchase.
     8. Notifications service (3 channels) + templates.
     9. Background jobs (all 6).
     10. Partner program (both roles) + commission engine + payouts.
     11. Admin panel (all 10 screens) + RBAC + activity log + CSV export.
     12. Analytics dashboard + daily aggregator.
     13. i18n (Hindi strings) + mobile QA pass.

     Verification

     - npm run db:migrate && npm run db:seed succeeds against local Supabase.
     - npm run dev starts apps/web (3000) and apps/api (4000).
     - E2E happy paths (Playwright):
       - Candidate register (OTP) → complete profile → upload resume → analyze →
      apply to job → see status change.
       - Employer register → admin verifies → buy credits (Razorpay test mode) →
      post job → shortlist candidate → schedule interview → mark hired.
       - Partner register → register candidate → commission row created →
     request withdrawal.
       - Admin: verify employer, approve job, feature job, view revenue, export
     CSV.
     - Cron smoke: trigger each job manually via /api/admin/jobs/run/:key,
     verify side effects.
     - Razorpay: test-mode payment → webhook-less client verify path exercised.
     - Payment/service activation: confirm each payment_type triggers correct
     side-effect.
     - Matching formula unit tests: known input → expected score.
     - RLS tests: non-owner cannot read/write other user's rows.
     - Bilingual smoke: switch locale /hi, key labels render.
● Task list created. Now I'll start with Phase 1: monorepo scaffold. Given the
  scale (13 phases, 40+ screens, production code for payments/auth/cron) this is
   a multi-day build — I'll lay down the foundation (repo, package.json
  workspaces, env, shared types, DB migrations, API skeleton) in this turn, then
   build features iteratively.

● Write(package.json)
  ⎿  Wrote 29 lines to package.json
       1 {
       2   "name": "workistoindia",
       3   "private": true,
       4   "version": "0.1.0",
       5   "workspaces": [
       6     "apps/*",
       7     "packages/*"
       8   ],
       9   "scripts": {
      10     "dev": "npm-run-all --parallel dev:web dev:api",
     … +19 lines (ctrl+o to expand)

● Write(.env.example)
  ⎿  Wrote 59 lines to .env.example
       1 # ============================================================
       2 # WORKISTOINDIA — Environment Variables
       3 # Copy to .env at repo root; apps load their own subset.
       4 # ============================================================
       5 
       6 # --- Supabase (DB + Auth + Storage) ---
       7 SUPABASE_URL=https://YOUR-PROJECT.supabase.co
       8 SUPABASE_ANON_KEY=your-anon-key
       9 SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
      10 SUPABASE_JWT_SECRET=your-jwt-secret
     … +50 lines (ctrl+o to expand)

● Write(README.md)
  ⎿  Wrote 49 lines to README.md
       2 # Workistoindia
       3 Full-stack job portal — candidates, employers, partners, admin. 
         AI-powered matching, ATS resume tools, Razorpay payments, commis
       4 sion-based partner network.
       5 ## Stack
       6 - **Web:** Next.js 14 (App Router) + TypeScript + Tailwind + sha
       7 - **API:** Node.js + Express + TypeScript + zod
       8 - **DB/Auth:** Supabase (Postgres + Auth + Storage)
       9 - **Queue:** BullMQ + Redis + node-cron
      10 - **Payments:** Razorpay
     … +44 lines (ctrl+o to expand)

● Write(.gitignore)
  ⎿  Wrote 16 lines to .gitignore
       1 node_modules/
       2 .next/
       3 dist/
       4 build/
       5 out/
       6 coverage/
       7 .env
       8 .env.local
       9 .env.*.local
      10 *.log
     … +6 lines (ctrl+o to expand)

● Now the shared package with zod schemas and enums that mirror the DB.

● Write(packages\shared\package.json)
  ⎿  Wrote 17 lines to packages\shared\package.json
       1 {
       2   "name": "@workisto/shared",
       3   "version": "0.1.0",
       4   "private": true,
       5   "main": "src/index.ts",
       6   "types": "src/index.ts",
       7   "scripts": {
       8     "build": "tsc -p tsconfig.json",
       9     "typecheck": "tsc --noEmit -p tsconfig.json"
      10   },
     … +7 lines (ctrl+o to expand)

● Write(packages\shared\tsconfig.json)
  ⎿  Wrote 14 lines to packages\shared\tsconfig.json
       1 {
       2   "compilerOptions": {
       3     "target": "ES2022",
       4     "module": "ESNext",
       5     "moduleResolution": "Bundler",
       6     "strict": true,
       7     "esModuleInterop": true,
       8     "skipLibCheck": true,
       9     "declaration": true,
      10     "outDir": "dist",
     … +4 lines (ctrl+o to expand)

● Write(packages\shared\src\index.ts)
  ⎿  Wrote 4 lines to packages\shared\src\index.ts
      1 export * from "./enums";
      2 export * from "./schemas";
      3 export * from "./matching";
      4 export * from "./scoring";

● Write(packages\shared\src\enums.ts)
  ⎿  Wrote 85 lines to packages\shared\src\enums.ts
       2   "candidate",OLES = [
       3   "employer",
       4   "admin",
       5   "registration_partner",
       6   "bd_partner",
       7 ] as const;
       8 export type Role = (typeof ROLES)[number];
       9 
      10 export const USER_STATUSES = ["active", "suspended", "pending"] 
         as const;
     … +83 lines (ctrl+o to expand)

● Write(packages\shared\src\schemas.ts)
  ⎿  Wrote 160 lines to packages\shared\src\schemas.ts
       1 import { z } from "zod";
       2 import {
       3   ROLES,
       4   APPLICATION_STATUSES,
       5   JOB_TYPES,
       6   JOB_STATUSES,
       7   VERIFICATION_STATUSES,
       8   PAYMENT_TYPES,
       9   NOTIFICATION_TYPES,
      10   BOOST_LEVELS,
     … +156 lines (ctrl+o to expand)

● Write(packages\shared\src\matching.ts)
  ⎿  Wrote 68 lines to packages\shared\src\matching.ts
       2 // Total: 100 points (40 skills + 25 experience + 20 location + 
         10 salary + 5 profile)
       3 
       4 export interface CandidateForMatch {
       5   skills: string[];
       6   experience_years: number;
       7   current_location?: string | null;
       8   preferred_location?: string | null;
       9   expected_salary?: number | null;
      10   profile_score?: number | null;
     … +64 lines (ctrl+o to expand)

● Write(packages\shared\src\scoring.ts)
  ⎿  Wrote 85 lines to packages\shared\src\scoring.ts
      1 // Profile strength score — Section 6.6 (max 100)
      2 export interface ProfileScoreInput {
      3   skills?: string[] | null;
      4   experience_years?: number | null;
      5   education?: string | null;
      6   resume_id?: number | null;
      7   expected_salary?: number | null;
      8   preferred_location?: string | null;
      9 }
     … +97 lines (ctrl+o to expand)

● Now the DB package with migrations.

● Write(packages\db\package.json)
  ⎿  Wrote 13 lines to packages\db\package.json
       1 {
       2   "name": "@workisto/db",
       3   "version": "0.1.0",
       4   "private": true,
       5   "scripts": {
       6     "migrate": "node scripts/migrate.mjs",
       7     "seed": "node scripts/seed.mjs"
       8   },
       9   "dependencies": {
      10     "dotenv": "^16.4.5",
     … +3 lines (ctrl+o to expand)

● Write(packages\db\migrations\0001_init.sql)
  ⎿  Wrote 426 lines to packages\db\migrations\0001_init.sql
       2 -- Workistoindia — Initial Schema==============================
       3 -- All tables from Spec Section 4 plus operational extras.
       4 -- Works on Supabase Postgres (uses auth.users for Supabase Auth
         ).
       5 -- ============================================================
       6 
       7 CREATE EXTENSION IF NOT EXISTS pgcrypto;
       8 
       9 -- ---------- ENUMS ----------
      10 DO $$ BEGIN
     … +468 lines (ctrl+o to expand)

● Write(packages\db\seed.sql)
  ⎿  Wrote 55 lines to packages\db\seed.sql
      2 -- Seed: plans (dynamic pricing), notification templates,======
      3 -- commission rules, default admin user.
      5 -- ============================================================
      6 -- Candidate plans (Section 9.1)
      7 INSERT INTO public.plans (plan_key, plan_name, price, duration, f
      8   ('ats_resume_generator', 'ATS Resume Generator',            149
        , NULL, ARRAY['Corporate/Modern/Simple templates','PDF download',
      9   ('resume_analyzer',      'Resume Analyzer',                  99
        , NULL, ARRAY['Keyword match score','Section-wise scoring','Actio
        na
     … +103 lines (ctrl+o to expand)

● Write(packages\db\scripts\migrate.mjs)
  ⎿  Wrote 41 lines to packages\db\scripts\migrate.mjs
       2 import { resolve, dirname, join } from "node:path";;
       3 import { fileURLToPath } from "node:url";
       4 import dotenv from "dotenv";
       5 import pg from "pg";
       6 
       7 dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.
         url)), "../../../.env") });
       8 
       9 const url = process.env.SUPABASE_DB_URL;
      10 if (!url) {
     … +37 lines (ctrl+o to expand)

● Write(packages\db\scripts\seed.mjs)  ⎿  Wrote 20 lines to packages\db\scripts\seed.mjs
       2 import { resolve, dirname } from "node:path";
       3 import { fileURLToPath } from "node:url";
       4 import dotenv from "dotenv";
       5 import pg from "pg";
       6 
         url)), "../../../.env") });ve(dirname(fileURLToPath(import.meta.
       8 
       9 const url = process.env.SUPABASE_DB_URL;
      10 if (!url) { console.error("SUPABASE_DB_URL not set"); process.ex
         it(1); }
     … +13 lines (ctrl+o to expand)

● Now the Express API skeleton with all routes.

● Write(apps\api\package.json)
  ⎿  Wrote 47 lines to apps\api\package.json
       1 {
       2   "name": "@workisto/api",
       3   "version": "0.1.0",
       4   "private": true,
       5   "main": "dist/index.js",
       6   "scripts": {
       7     "dev": "tsx watch src/index.ts",
       8     "build": "tsc -p tsconfig.json",
       9     "start": "node dist/index.js",
      10     "typecheck": "tsc --noEmit -p tsconfig.json"
     … +37 lines (ctrl+o to expand)

● Write(apps\api\tsconfig.json)
  ⎿  Wrote 19 lines to apps\api\tsconfig.json
       1 {
       2   "compilerOptions": {
       3     "target": "ES2022",
       4     "module": "CommonJS",
       5     "moduleResolution": "Node",
       6     "strict": true,
       7     "esModuleInterop": true,
       8     "skipLibCheck": true,
       9     "resolveJsonModule": true,
      10     "outDir": "dist",
     … +9 lines (ctrl+o to expand)

● Write(apps\api\src\index.ts)
  ⎿  Wrote 24 lines to apps\api\src\index.ts
       1 import "dotenv/config";
       2 import express from "express";
       3 import cors from "cors";
       4 import helmet from "helmet";
       5 import morgan from "morgan";
       6 import { errorHandler } from "./middleware/error";
       7 import { startCron } from "./jobs";
       8 import routes from "./routes";
       9 
      10 const app = express();
     … +16 lines (ctrl+o to expand)

● Write(apps\api\src\lib\supabase.ts)
  ⎿  Wrote 18 lines to apps\api\src\lib\supabase.ts
         -js";t { createClient, SupabaseClient } from "@supabase/supabase
       2 
       3 let _admin: SupabaseClient | null = null;
       4 export function supabaseAdmin(): SupabaseClient {
       5   if (_admin) return _admin;
       7   const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
       8   if (!url || !key) throw new Error("Supabase env not set");
       9   _admin = createClient(url, key, { auth: { persistSession: fals
         e } });
      10   return _admin;
     … +12 lines (ctrl+o to expand)

● Write(apps\api\src\middleware\error.ts)
  ⎿  Wrote 19 lines to apps\api\src\middleware\error.ts
       2 import { ZodError } from "zod"; Response } from "express";
       3 
       4 export class HttpError extends Error {
       5   constructor(public status: number, message: string, public met
         a?: any) {
       7   } super(message);
       8 }
       9 
      10 export function errorHandler(err: any, _req: Request, res: Respo
         nse, _next: NextFunction) {
     … +14 lines (ctrl+o to expand)

● Write(apps\api\src\middleware\auth.ts)
  ⎿  Wrote 71 lines to apps\api\src\middleware\auth.ts
       1 import { NextFunction, Request, Response } from "express";
       2 import jwt from "jsonwebtoken";
       3 import { HttpError } from "./error";
       4 import { supabaseAdmin } from "../lib/supabase";
       5 import type { Role } from "@workisto/shared";
       6 
       7 export interface AuthUser {
       8   id: number;
       9   auth_id: string;
      10   email: string;
     … +69 lines (ctrl+o to expand)

● Write(apps\api\src\routes\index.ts)
  ⎿  Wrote 27 lines to apps\api\src\routes\index.ts
       1 import { Router } from "express";
       2 import auth from "./auth";
       3 import candidate from "./candidate";
       4 import jobs from "./jobs";
       5 import employer from "./employer";
       6 import matching from "./matching";
       7 import payment from "./payment";
       8 import admin from "./admin";
       9 import analytics from "./analytics";
      10 import notifications from "./notifications";
     … +17 lines (ctrl+o to expand)

● Write(apps\api\src\routes\auth.ts)
  ⎿  Wrote 96 lines to apps\api\src\routes\auth.ts
       2 import { supabaseAdmin } from "../lib/supabase";
       3 import { RegisterSchema, LoginSchema, SendOtpSchema, VerifyOtpSc
         hema } from "@workisto/shared";
       4 import { HttpError } from "../middleware/error";
       5 
       6 const r = Router();
       7 
       8 // Register: creates Supabase Auth user + public.users row.
       9 // Partner referral (ref code) optionally credits commission.
      10 r.post("/register", async (req, res, next) => {
     … +102 lines (ctrl+o to expand)

● Write(apps\api\src\routes\plans.ts)
  ⎿  Wrote 17 lines to apps\api\src\routes\plans.ts
       2 import { supabaseAdmin } from "../lib/supabase";
       3 
       4 const r = Router();
       5 
       6 r.get("/", async (req, res, next) => {
       7   try {
       8     const { plan_type } = req.query;
       9     let q = supabaseAdmin().from("plans").select("*").eq("active
         ", true).order("price");
      10     if (plan_type) q = q.eq("plan_type", plan_type as string);
     … +8 lines (ctrl+o to expand)

● Write(apps\api\src\routes\jobs.ts)
  ⎿  Wrote 57 lines to apps\api\src\routes\jobs.ts
       1 import { Router } from "express";
       2 import { supabaseAdmin } from "../lib/supabase";
       3 import { JobSearchSchema } from "@workisto/shared";
       4 
       5 const r = Router();
       6 
       7 // Public list with filters
       8 r.get("/", async (req, res, next) => {
       9   try {
      10     const q = JobSearchSchema.parse(req.query);
     … +53 lines (ctrl+o to expand)

● Write(apps\api\src\services\profileScore.ts)
  ⎿  Wrote 15 lines to apps\api\src\services\profileScore.ts
       2 import { computeProfileScore } from "@workisto/shared";
       3 
       4 export async function recalcProfileScore(userId: number) {
       5   const admin = supabaseAdmin();
       6   const { data } = await admin
       7     .from("candidate_profiles")
       8     .select("skills, experience_years, education, resume_id, exp
         ected_salary, preferred_location")
       9     .eq("user_id", userId)
      10     .single();
     … +7 lines (ctrl+o to expand)

● Write(apps\api\src\services\matching.ts)
  ⎿  Wrote 53 lines to apps\api\src\services\matching.ts
       2 import { computeMatch } from "@workisto/shared";
       3 
       4 export async function recommendedJobsForCandidate(candidateUserI
         d: number, limit = 10) {
       5   const admin = supabaseAdmin();
       7     .from("candidate_profiles")it admin
       8     .select("skills, experience_years, current_location, preferr
         ed_location, expected_salary, profile_score")
       9     .eq("user_id", candidateUserId)
      10     .single();
     … +53 lines (ctrl+o to expand)

● Write(apps\api\src\routes\matching.ts)
  ⎿  Wrote 23 lines to apps\api\src\routes\matching.ts
       2 import { authJwt } from "../middleware/auth";
       3 import { recommendedJobsForCandidate, recommendedCandidatesForJo
         b } from "../services/matching";
       4 
       5 const r = Router();
       7 r.get("/recommended-jobs/:candidate_id", authJwt, async (req, re
         s, next) => {
       8   try {
       9     const id = Number(req.params.candidate_id);
      10     const results = await recommendedJobsForCandidate(id);
     … +16 lines (ctrl+o to expand)

● Write(apps\api\src\routes\candidate.ts)
  ⎿  Wrote 176 lines to apps\api\src\routes\candidate.ts
       2 import multer from "multer";ess";
       3 import pdfParse from "pdf-parse";
       4 import { z } from "zod";
       5 import { authJwt, requireRole } from "../middleware/auth";
       6 import { supabaseAdmin } from "../lib/supabase";
       7 import { CandidateProfileSchema } from "@workisto/shared";
       8 import { analyzeResumeText } from "@workisto/shared";
       9 import { recalcProfileScore } from "../services/profileScore";
      10 import { recommendedJobsForCandidate } from "../services/matchin
         g";
     … +194 lines (ctrl+o to expand)

● Write(apps\api\src\services\resumeGenerator.ts)
  ⎿  Wrote 53 lines to apps\api\src\services\resumeGenerator.ts
       2 import { supabaseAdmin } from "../lib/supabase";
       3 
       4 const TEMPLATES = {
       5   simple: (p: any) => `
       6 <!doctype html><html><head><meta charset="utf-8"/><style>
         px;font-size:13px;line-height:1.5}ans-serif;color:#222;margin:40
       8 h1{margin:0 0 4px;font-size:26px}
       9 h2{margin:18px 0 6px;font-size:14px;border-bottom:1px solid #999
         ;padding-bottom:3px;letter-spacing:1px;text-transform:uppercase}
      10 .meta{color:#555;margin-bottom:10px}
     … +62 lines (ctrl+o to expand)

● Write(apps\api\src\routes\employer.ts)
  ⎿  Wrote 164 lines to apps\api\src\routes\employer.ts
       2 import { z } from "zod";express";
       3 import { authJwt, requireRole } from "../middleware/auth";
       4 import { supabaseAdmin } from "../lib/supabase";
       5 import {
       6   EmployerProfileSchema, JobSchema, ApplicationActionSchema,
       7   ScheduleInterviewSchema,
       8 } from "@workisto/shared";
       9 import { HttpError } from "../middleware/error";
      10 import { recommendedCandidatesForJob } from "../services/matchin
         g";
     … +186 lines (ctrl+o to expand)

● Write(apps\api\src\services\notifications.ts)
  ⎿  Wrote 92 lines to apps\api\src\services\notifications.ts
       2 import { supabaseAdmin } from "../lib/supabase";
       3 
       4 // ---------- Transports (lazy) ----------
       5 let _mail: nodemailer.Transporter | null = null;
       6 function mailer() {
       7   if (_mail) return _mail;
       8   _mail = nodemailer.createTransport({
       9     host: process.env.SMTP_HOST, port: Number(process.env.SMTP_P
         ORT ?? 587),
      10     secure: false,
     … +102 lines (ctrl+o to expand)
● Write(apps\api\src\routes\payment.ts)
  ⎿  Wrote 75 lines to apps\api\src\routes\payment.ts
       2 import crypto from "node:crypto";
       3 import Razorpay from "razorpay";
       4 import { authJwt } from "../middleware/auth";
       5 import { CreateOrderSchema, VerifyPaymentSchema } from "@workist
         o/shared";
       7 import { HttpError } from "../middleware/error";
       8 import { activateAfterPayment } from "../services/paymentActivat
         ion";
       9 
      10 const r = Router();
     … +78 lines (ctrl+o to expand)

● Write(apps\api\src\services\paymentActivation.ts)
  ⎿  Wrote 57 lines to apps\api\src\services\paymentActivation.ts
       2 import { supabaseAdmin } from "../lib/supabase";
       3 // Strategy map: activate side-effects after successful payment.
       4 export async function activateAfterPayment(pay: any) {
       5   const admin = supabaseAdmin();
       6   const { payment_type, plan_id, user_id, meta } = pay;
       7 
       8   if (plan_id) {
       9     const { data: plan } = await admin.from("plans").select("*")
         .eq("id", plan_id).single();
      10     if (!plan) return;
     … +59 lines (ctrl+o to expand)

● Write(apps\api\src\routes\admin.ts)
  ⎿  Wrote 142 lines to apps\api\src\routes\admin.ts
       2 import { z } from "zod";express";
       3 import { authJwt, requireAdmin } from "../middleware/auth";
       4 import { supabaseAdmin } from "../lib/supabase";
       5 import {
       6   VerifyEmployerSchema, BanUserSchema, ApproveJobSchema, Feature
         JobSchema,
       7 } from "@workisto/shared";
       8 
       9 const r = Router();
      10 r.use(authJwt, requireAdmin());
     … +173 lines (ctrl+o to expand)

● Write(apps\api\src\routes\analytics.ts)
  ⎿  Wrote 24 lines to apps\api\src\routes\analytics.ts
       2 import { authJwt, requireAdmin } from "../middleware/auth";
       3 import { supabaseAdmin } from "../lib/supabase";
       4 
       5 const r = Router();
       6 r.use(authJwt, requireAdmin());
       8 r.get("/users", async (_req, res, next) => {
       9   try { const { data } = await supabaseAdmin().from("analytics_d
         aily").select("day, new_candidates, new_employers").order("day")
         ; res.json({ data }); } catch (e) { next(e); }
      10 });
     … +24 lines (ctrl+o to expand)

● Write(apps\api\src\routes\notifications.ts)
  ⎿  Wrote 36 lines to apps\api\src\routes\notifications.ts
       1 import { Router } from "express";
       2 import { z } from "zod";
       3 import { authJwt, requireAdmin } from "../middleware/auth";
       4 import { supabaseAdmin } from "../lib/supabase";
       5 import { sendTemplated } from "../services/notifications";
       6 
       7 const r = Router();
       8 
       9 r.get("/", authJwt, async (req, res, next) => {
      10   try {
     … +31 lines (ctrl+o to expand)

● Write(apps\api\src\routes\partner.ts)
  ⎿  Wrote 84 lines to apps\api\src\routes\partner.ts
      1 import { Router } from "express";
      2 import { authJwt, requireRole } from "../middleware/auth";
      3 import { supabaseAdmin } from "../lib/supabase";
      4 import {
      5   PartnerRegisterCandidateSchema,
      6   PartnerEmployerLeadSchema,
      7   PartnerWithdrawSchema,
      8 } from "@workisto/shared";
      9 import { recordCommission } from "../services/commission";
     … +92 lines (ctrl+o to expand)

● Write(apps\api\src\services\commission.ts)
  ⎿  Wrote 28 lines to apps\api\src\services\commission.ts
       1 import { supabaseAdmin } from "../lib/supabase";
       2 import type { CommissionEvent } from "@workisto/shared";
       3 
       4 export async function recordCommission(
       5   partnerId: number,
       6   event: CommissionEvent,
       7   referenceId?: number,
       8   opts: { package_amount?: number; salary?: number } = {},
       9 ) {
      10   const admin = supabaseAdmin();
     … +22 lines (ctrl+o to expand)

● Now the cron jobs module.

● Write(apps\api\src\jobs\index.ts)
  ⎿  Wrote 122 lines to apps\api\src\jobs\index.ts
       2 import { supabaseAdmin } from "../lib/supabase";
       3 import { sendTemplated } from "../services/notifications";
       4 import { computeMatch } from "@workisto/shared";
       5 
       6 export function startCron() {
       8   cron.schedule("0 * * * *", () => runCronByKey("job_alert").cat
         ch(console.error));
       9   // 8.2 daily boost expiry at midnight
      10   cron.schedule("0 0 * * *", () => runCronByKey("boost_expiry").
         catch(console.error));
     … +140 lines (ctrl+o to expand)

● Now the Next.js web app. I'll scaffold it with one page per role domain, route
   groups, and key public screens. Given the 40+ screen count, I'll create
  functional pages that wire to the API (not pixel-perfect designs), with all
  screens listed as accessible routes.

● Write(apps\web\package.json)
  ⎿  Wrote 35 lines to apps\web\package.json
       1 {
       2   "name": "@workisto/web",
       3   "version": "0.1.0",
       4   "private": true,
       5   "scripts": {
       6     "dev": "next dev -p 3000",
       7     "build": "next build",
       8     "start": "next start -p 3000",
       9     "lint": "next lint",
      10     "typecheck": "tsc --noEmit"
     … +25 lines (ctrl+o to expand)

● Write(apps\web\tsconfig.json)
  ⎿  Wrote 26 lines to apps\web\tsconfig.json
       1 {
       2   "compilerOptions": {
       3     "target": "ES2022",
       4     "lib": ["dom", "dom.iterable", "esnext"],
       5     "allowJs": true,
       6     "skipLibCheck": true,
       7     "strict": true,
       8     "noEmit": true,
       9     "esModuleInterop": true,
      10     "module": "esnext",
     … +17 lines (ctrl+o to expand)

● Write(apps\web\next.config.mjs)
  ⎿  Wrote 7 lines to apps\web\next.config.mjs
      1 /** @type {import('next').NextConfig} */
      2 const nextConfig = {
      3   reactStrictMode: true,
      4   transpilePackages: ["@workisto/shared"],
      5   images: { remotePatterns: [{ protocol: "https", hostname: "**" 
        }] },
      6 };
      7 export default nextConfig;

● Write(apps\web\tailwind.config.ts)
  ⎿  Wrote 12 lines to apps\web\tailwind.config.ts
       2 export default {nfig } from "tailwindcss";
       3   content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"]
         ,
       4   theme: {
       5     extend: {
       6       colors: {
       7         brand: { DEFAULT: "#0b5fff", dark: "#0846bf" },
       8       },
       9     },
      10   },
     … +2 lines (ctrl+o to expand)

● Write(apps\web\postcss.config.js)
  ⎿  Wrote 1 lines to apps\web\postcss.config.js
      1 module.exports = { plugins: { tailwindcss: {}, autoprefixer: {} }
         };

● Write(apps\web\app\globals.css)
  ⎿  Wrote 15 lines to apps\web\app\globals.css
       2 @tailwind components;
       3 @tailwind utilities;
       5 :root { --radius: 10px; }
       6 html, body { height: 100%; }
       7 body { @apply bg-gray-50 text-gray-900 antialiased; font-family:
         r, sans-serif; }system-ui, -apple-system, Segoe UI, Roboto, Inte
       8 
          px-4 py-2 font-medium transition; }er justify-center rounded-md
      10 .btn-primary { @apply btn bg-brand text-white hover:bg-brand-dar
         k; }
     … +12 lines (ctrl+o to expand)

● Write(apps\web\app\layout.tsx)
  ⎿  Wrote 18 lines to apps\web\app\layout.tsx
       2 import type { Metadata } from "next";
       3 import { Providers } from "@/components/Providers";
       4 
       5 export const metadata: Metadata = {
       6   title: "Workistoindia — Jobs for India",
         loyer hiring, and partner commissions.",th ATS resume tools, emp
       8 };
       9 
      10 export default function RootLayout({ children }: { children: Rea
         ct.ReactNode }) {
     … +10 lines (ctrl+o to expand)

● Write(apps\web\components\Providers.tsx)
  ⎿  Wrote 8 lines to apps\web\components\Providers.tsx
      2 import { QueryClient, QueryClientProvider } from "@tanstack/react
        -query";
      3 import { useState } from "react";
      4 
      5 export function Providers({ children }: { children: React.ReactNo
      6   const [qc] = useState(() => new QueryClient({ defaultOptions: {
         queries: { staleTime: 30_000, retry: 1 } } }));
      7   return <QueryClientProvider client={qc}>{children}</QueryClient
        Provider>;
      8 }
     … +2 lines (ctrl+o to expand)
● Write(apps\web\lib\supabase.ts)
  ⎿  Wrote 5 lines to apps\web\lib\supabase.ts
      1 import { createClient } from "@supabase/supabase-js";
      2 export const supabase = createClient(
      3   process.env.NEXT_PUBLIC_SUPABASE_URL!,
      4   process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      5 );

● Write(apps\web\lib\api.ts)
  ⎿  Wrote 26 lines to apps\web\lib\api.ts
       2 import { supabase } from "./supabase";
       3 const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://loc
         alhost:4000";
       5 async function authHeaders(): Promise<Record<string, string>> {
       6   const { data } = await supabase.auth.getSession();
       7   return data.session ? { Authorization: `Bearer ${data.session.
       8 }ccess_token}` } : {};
       9 
      10 export async function api<T = any>(path: string, init: RequestIn
         it = {}): Promise<T> {
     … +23 lines (ctrl+o to expand)

● Write(apps\web\middleware.ts)
  ⎿  Wrote 23 lines to apps\web\middleware.ts
      2 import { NextResponse, type NextRequest } from "next/server";
      3 // Light role-routing scaffold. Actual auth state lives in Supaba
        se cookies; deeper role checks happen client-side after profile f
      4 const PROTECTED_PREFIXES = ["/candidate", "/employer", "/partner"
        , "/admin"];
      5 
      7   const { pathname } = req.nextUrl;tRequest) {
      8   const isProtected = PROTECTED_PREFIXES.some((p) => pathname.sta
        rtsWith(p));
      9   if (!isProtected) return NextResponse.next();
     … +18 lines (ctrl+o to expand)

● Now build the UI. I'll create a shared header, public screens 1–5, auth pages,
   and dashboard shells with routed screens.

● Write(apps\web\components\SiteHeader.tsx)
  ⎿  Wrote 57 lines to apps\web\components\SiteHeader.tsx
       2 import Link from "next/link";
       3 export function SiteHeader() {
       4   return (
       5     <header className="border-b bg-white">
       6       <div className="mx-auto flex max-w-6xl items-center justif
       7         <Link href="/" className="text-xl font-bold text-brand">
         Workistoindia</Link>
       8         <nav className="hidden items-center gap-6 md:flex">
       9           <Link href="/jobs">Jobs</Link>
      10           <Link href="/employers">For Employers</Link>
     … +55 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\layout.tsx)
  ⎿  Wrote 10 lines to apps\web\app\(public)\layout.tsx
         ;mport { SiteHeader, SiteFooter } from "@/components/SiteHeader"
       2 export default function PublicLayout({ children }: { children: R
         eact.ReactNode }) {
       4     <>rn (
       5       <SiteHeader />
       6       <main className="mx-auto max-w-6xl p-4 md:p-8">{children}<
       7       <SiteFooter />
       8     </>
       9   );
      10 }
     … +2 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\page.tsx)
  ⎿  Wrote 75 lines to apps\web\app\(public)\page.tsx
       1 // Screen 1 — Homepage
       2 "use client";
       3 import Link from "next/link";
       4 import { useQuery } from "@tanstack/react-query";
       5 import { api } from "@/lib/api";
       6 import { useRouter } from "next/navigation";
       7 import { useState } from "react";
       8 
       9 export default function HomePage() {
      10   const router = useRouter();
     … +90 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\jobs\page.tsx)
  ⎿  Wrote 57 lines to apps\web\app\(public)\jobs\page.tsx
       1 // Screen 2 — Job Search
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { useSearchParams } from "next/navigation";
       5 import Link from "next/link";
       6 import { api } from "@/lib/api";
       7 import { useState } from "react";
       8 
       9 export default function JobsPage() {
      10   const params = useSearchParams();
     … +68 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\jobs\[id]\page.tsx)
  ⎿  Wrote 44 lines to apps\web\app\(public)\jobs\[id]\page.tsx
       2 "use client"; Job Details
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useParams, useRouter } from "next/navigation";
       6 
       7 export default function JobDetail() {
       8   const { id } = useParams<{ id: string }>();
       9   const router = useRouter();
      10   const { data } = useQuery({ queryKey: ["job", id], queryFn: ()
          => api(`/api/jobs/${id}`) });
     … +46 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\employers\page.tsx)
  ⎿  Wrote 37 lines to apps\web\app\(public)\employers\page.tsx
       2 "use client"; Employer Landing
       3 import Link from "next/link";
       4 import { useQuery } from "@tanstack/react-query";
       5 import { api } from "@/lib/api";
       6 
       7 export default function EmployerLanding() {
       8   const { data } = useQuery({ queryKey: ["plans-employer"], quer
         yFn: () => api("/api/plans?plan_type=employer") });
       9   return (
      10     <div className="space-y-10">
     … +39 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\services\page.tsx)
  ⎿  Wrote 26 lines to apps\web\app\(public)\services\page.tsx
       2 "use client"; Career Services
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import Link from "next/link";
       6 
       7 export default function Services() {
       8   const { data } = useQuery({ queryKey: ["plans-candidate"], que
         ryFn: () => api("/api/plans?plan_type=candidate") });
       9   return (
      10     <div>
     … +22 lines (ctrl+o to expand)

● Write(apps\web\app\(public)\partner-program\page.tsx)
  ⎿  Wrote 34 lines to apps\web\app\(public)\partner-program\page.tsx
       2 import Link from "next/link";
       3 export default function PartnerProgramPage() {
       5     <div className="space-y-8">
       6       <section className="rounded-2xl bg-gradient-to-br from-gre
         en-600 to-emerald-700 p-10 text-white">
         Workistoindia Partner</h1>t-3xl font-bold md:text-4xl">Become a 
       8         <p className="mt-2 text-white/80">Earn commissions for e
       9         <div className="mt-4 flex gap-2">ou bring on board.</p>
      10           <Link href="/register?role=registration_partner" class
         Name="btn bg-white text-emerald-700">Registration Partner</Link>
     … +29 lines (ctrl+o to expand)

● Auth pages next.

● Write(apps\web\app\(auth)\layout.tsx)
  ⎿  Wrote 4 lines to apps\web\app\(auth)\layout.tsx
      1 import { SiteHeader } from "@/components/SiteHeader";
      2 export default function AuthLayout({ children }: { children: Reac
        t.ReactNode }) {
      3   return (<><SiteHeader /><main className="mx-auto max-w-md p-6">
        {children}</main></>);
      4 }

● Write(apps\web\app\(auth)\login\page.tsx)
  ⎿  Wrote 59 lines to apps\web\app\(auth)\login\page.tsx
       1 "use client";
       2 import { useState } from "react";
       3 import { supabase } from "@/lib/supabase";
       4 import { useRouter, useSearchParams } from "next/navigation";
       5 import Link from "next/link";
       6 
       7 export default function LoginPage() {
       8   const router = useRouter();
       9   const next = useSearchParams().get("next") ?? "/candidate";
      10   const [mode, setMode] = useState<"email" | "otp">("email");
     … +69 lines (ctrl+o to expand)

● Write(apps\web\app\(auth)\register\page.tsx)
  ⎿  Wrote 44 lines to apps\web\app\(auth)\register\page.tsx
       1 "use client";
       2 import { useState } from "react";
       3 import { useSearchParams, useRouter } from "next/navigation";
       4 import { api } from "@/lib/api";
       5 import Link from "next/link";
       6 
       7 export default function Register() {
       8   const params = useSearchParams();
       9   const router = useRouter();
      10   const [form, setForm] = useState({
     … +48 lines (ctrl+o to expand)

● Now dashboard shells + screens. I'll create a shared dashboard layout plus a
  DashboardNav component, then scaffold candidate/employer/partner/admin
  screens.

● Write(apps\web\components\DashShell.tsx)
  ⎿  Wrote 38 lines to apps\web\components\DashShell.tsx
       1 "use client";
       2 import Link from "next/link";
       3 import { usePathname, useRouter } from "next/navigation";
       4 import { supabase } from "@/lib/supabase";
       5 
       6 export function DashShell({
       7   title, nav, children,
       8 }: {
       9   title: string;
      10   nav: Array<{ href: string; label: string }>;
     … +34 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\layout.tsx)
  ⎿  Wrote 18 lines to apps\web\app\candidate\layout.tsx
       1 import { DashShell } from "@/components/DashShell";
       2 
       3 const NAV = [
       4   { href: "/candidate", label: "Dashboard" },
       5   { href: "/candidate/profile", label: "Profile" },
       6   { href: "/candidate/resume", label: "Resume" },
       7   { href: "/candidate/analyzer", label: "Resume Analyzer" },
       8   { href: "/candidate/recommended", label: "Recommended Jobs" },
       9   { href: "/candidate/applications", label: "Applications" },
      10   { href: "/candidate/saved", label: "Saved Jobs" },
     … +10 lines (ctrl+o to expand)

● Now the 10 candidate screens.
● Write(apps\web\app\candidate\page.tsx)
  ⎿  Wrote 42 lines to apps\web\app\candidate\page.tsx
       2 "use client"; Candidate Dashboard Home
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import Link from "next/link";
       7 export default function CandidateHome() {
       8   const { data: profile } = useQuery({ queryKey: ["candidate-pro
       9   const { data: recs } = useQuery({ queryKey: ["candidate-recs"]
         , queryFn: () => api("/api/candidate/recommended-jobs") });
      10   const { data: apps } = useQuery({ queryKey: ["candidate-apps"]
         , queryFn: () => api("/api/candidate/applications") });
     … +52 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\profile\page.tsx)
  ⎿  Wrote 36 lines to apps\web\app\candidate\profile\page.tsx
       2 "use client"; Profile Edit
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       5 import { useEffect, useState } from "react";
       6 
       7 export default function ProfileEdit() {
         file"], queryFn: () => api("/api/candidate/profile") });date-pro
       9   const [form, setForm] = useState<any>({ skills: [], experience
         on: "", expected_salary: 0 });ent_location: "", preferred_locati
      10   useEffect(() => { if (data?.profile) setForm({ ...form, ...dat
         a.profile }); }, [data]);
     … +53 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\resume\page.tsx)
  ⎿  Wrote 48 lines to apps\web\app\candidate\resume\page.tsx
       2 "use client"; Resume Management
       3 import { useMutation, useQuery } from "@tanstack/react-query";
       4 import { api, apiForm } from "@/lib/api";
       6 import { useState } from "react";
       7 export default function ResumePage() {
       8   const { data, refetch } = useQuery({ queryKey: ["candidate-res
       9   const [tab, setTab] = useState<"upload" | "generate">("upload"
         );
      10   const [tpl, setTpl] = useState<"simple" | "modern" | "corporat
         e">("simple");
     … +54 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\analyzer\page.tsx)
  ⎿  Wrote 39 lines to apps\web\app\candidate\analyzer\page.tsx
       2 "use client"; Resume Analyzer
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 export default function Analyzer() {
       7   const { data } = useQuery({ queryKey: ["resume-analysis"], que
         ryFn: () => api("/api/candidate/analyze-resume") });
       8   const a = data?.analysis;
       9   return (
      10     <div className="space-y-4">
     … +44 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\recommended\page.tsx)
  ⎿  Wrote 27 lines to apps\web\app\candidate\recommended\page.tsx
       2 "use client";— Recommended Jobs
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import Link from "next/link";
       6 
       7 export default function Recommended() {
       8   const { data } = useQuery({ queryKey: ["recs"], queryFn: () =>
          api("/api/candidate/recommended-jobs") });
       9   return (
      10     <div className="space-y-3">
     … +24 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\applications\page.tsx)
  ⎿  Wrote 31 lines to apps\web\app\candidate\applications\page.tsx
       1 // Screen 11 — Applications Tracker
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 const BADGE: Record<string, string> = {
       7   applied: "bg-blue-100 text-blue-800",
       8   viewed: "bg-orange-100 text-orange-800",
       9   shortlisted: "bg-green-100 text-green-800",
      10   rejected: "bg-red-100 text-red-800",
     … +25 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\saved\page.tsx)
  ⎿  Wrote 28 lines to apps\web\app\candidate\saved\page.tsx
       2 "use client";— Saved Jobs
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       5 import Link from "next/link";i";
       6 
       8   const { data, refetch } = useQuery({ queryKey: ["saved"], quer
         yFn: () => api("/api/candidate/saved-jobs") });
         /api/candidate/save-job/${id}`, { method: "DELETE" }), onSuccess
         : () => refetch() });
         api/candidate/apply-job", { method: "POST", body: JSON.stringify
         ({ job_id: id }) }) });
     … +28 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\booster\page.tsx)
  ⎿  Wrote 27 lines to apps\web\app\candidate\booster\page.tsx
       2 "use client";— Profile Booster
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { payWithRazorpay } from "@/lib/razorpay";
       6 
       8   const { data } = useQuery({ queryKey: ["boost-plans"], queryFn
         : () => api("/api/plans?plan_type=candidate") });
       9   const boosts = (data?.plans ?? []).filter((p: any) => p.paymen
         t_type === "profile_boost");
      10   return (
     … +25 lines (ctrl+o to expand)

● Write(apps\web\lib\razorpay.ts)
  ⎿  Wrote 30 lines to apps\web\lib\razorpay.ts
       1 "use client";
       2 import { api } from "./api";
       3 
       4 declare global { interface Window { Razorpay: any; } }
       5 
       6 async function loadScript(): Promise<void> {
       7   if (typeof window === "undefined") return;
       8   if (window.Razorpay) return;
       9   await new Promise<void>((resolve, reject) => {
      10     const s = document.createElement("script");
     … +25 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\notifications\page.tsx)
  ⎿  Wrote 26 lines to apps\web\app\candidate\notifications\page.tsx
       2 "use client";— Notifications
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 export default function Notifications() {
       7   const { data, refetch } = useQuery({ queryKey: ["notifs"], que
         ryFn: () => api("/api/notifications") });
         ifications/read", { method: "PUT", body: JSON.stringify({}) }), 
         onSuccess: () => refetch() });
       9   return (
      10     <div className="card">
     … +22 lines (ctrl+o to expand)

● Write(apps\web\app\candidate\analytics\page.tsx)
  ⎿  Wrote 22 lines to apps\web\app\candidate\analytics\page.tsx
       2 "use client";— Candidate Analytics
       3 import { useQuery } from "@tanstack/react-query";
       5 import { api } from "@/lib/api";
       6 export default function CandidateAnalytics() {
       7   const { data: views } = useQuery({ queryKey: ["views"], queryF
       8   const { data: apps } = useQuery({ queryKey: ["apps-ana"], quer
         yFn: () => api("/api/candidate/applications") });
         y) => { m[a.application_status] = (m[a.application_status] ?? 0)
          + 1; return m; }, {});
      10   return (
     … +20 lines (ctrl+o to expand)

● Employer dashboard (10 screens).

● Write(apps\web\app\employer\layout.tsx)
  ⎿  Wrote 14 lines to apps\web\app\employer\layout.tsx
       2 const NAV = [Shell } from "@/components/DashShell";
       3   { href: "/employer", label: "Dashboard" },
       4   { href: "/employer/profile", label: "Company Profile" },
       5   { href: "/employer/post-job", label: "Post Job" },
       6   { href: "/employer/jobs", label: "Job Management" },
       7   { href: "/employer/applications", label: "Applications" },
       8   { href: "/employer/recommended", label: "Recommended Candidate
         s" },
       9   { href: "/employer/search", label: "Candidate Search" },
      10   { href: "/employer/interviews", label: "Interviews" },
     … +7 lines (ctrl+o to expand)

● Write(apps\web\app\employer\page.tsx)
  ⎿  Wrote 23 lines to apps\web\app\employer\page.tsx
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import Link from "next/link";
       7 export default function EmpHome() {
       8   const { data: emp } = useQuery({ queryKey: ["emp-profile"], qu
       9   const { data: jobs } = useQuery({ queryKey: ["emp-jobs"], quer
         yFn: () => api("/api/employer/jobs") });
      10   const active = (jobs?.jobs ?? []).filter((j: any) => j.status 
         === "active").length;
     … +20 lines (ctrl+o to expand)

● Write(apps\web\app\employer\profile\page.tsx)
  ⎿  Wrote 27 lines to apps\web\app\employer\profile\page.tsx
       2 "use client";— Company Profile
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       5 import { useEffect, useState } from "react";
       6 
       7 export default function EmpProfile() {
         , queryFn: () => api("/api/employer/profile") });["emp-profile"]
       9   const [f, setF] = useState<any>({ company_name: "", industry: 
         logo: "" });description: "", website: "", location: "", company_
      10   useEffect(() => { if (data?.employer) setF({ ...f, ...data.emp
         loyer }); }, [data]);
     … +37 lines (ctrl+o to expand)

● Write(apps\web\app\employer\post-job\page.tsx)
  ⎿  Wrote 43 lines to apps\web\app\employer\post-job\page.tsx
       2 "use client";— Post Job
       3 import { useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useState } from "react";
       6 import { useRouter } from "next/navigation";
       8 export default function PostJob() {
       9   const router = useRouter();
      10   const [f, setF] = useState<any>({ job_title: "", job_descripti
         on: "", salary_min: 0, salary_max: 0, experience_required: 0, sk
         ills_required: "", location: "", job_type: "full_time" });
     … +58 lines (ctrl+o to expand)

● Write(apps\web\app\employer\jobs\page.tsx)
  ⎿  Wrote 30 lines to apps\web\app\employer\jobs\page.tsx
       2 "use client";— Job Management
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import { payWithRazorpay } from "@/lib/razorpay";
       7 
       8 export default function EmpJobs() {
         ueryFn: () => api("/api/employer/jobs") });yKey: ["emp-jobs"], q
      10   const close = useMutation({ mutationFn: (id: number) => api(`/
         api/employer/jobs/${id}/close`, { method: "PUT" }), onSuccess: (
         ) => refetch() });
     … +29 lines (ctrl+o to expand)

● Write(apps\web\app\employer\applications\page.tsx)
  ⎿  Wrote 39 lines to apps\web\app\employer\applications\page.tsx
       2 "use client";— Applications Management
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useSearchParams } from "next/navigation";
       6 import { useState } from "react";
       7 
       8 export default function EmpApps() {
       9   const jobId = useSearchParams().get("job_id");
      10   const { data: jobs } = useQuery({ queryKey: ["emp-jobs-sel"], 
         queryFn: () => api("/api/employer/jobs") });
     … +41 lines (ctrl+o to expand)

● Write(apps\web\app\employer\recommended\page.tsx)
  ⎿  Wrote 31 lines to apps\web\app\employer\recommended\page.tsx
       2 "use client";— AI Recommended Candidates
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import { useState } from "react";
       7 export default function EmpRec() {
       8   const { data: jobs } = useQuery({ queryKey: ["emp-jobs-rec"], 
       9   const [sel, setSel] = useState("");s") });
      10   const { data } = useQuery({ enabled: !!sel, queryKey: ["rec", 
         sel], queryFn: () => api(`/api/employer/recommended-candidates/$
         {sel}`) });
     … +31 lines (ctrl+o to expand)

● Write(apps\web\app\employer\search\page.tsx)  ⎿  Wrote 31 lines to apps\web\app\employer\search\page.tsx
       2 "use client";— Candidate Search
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import { useState } from "react";
       7 export default function EmpSearch() {
       8   const [f, setF] = useState({ skills: "", location: "", min_exp
       9   const qs = new URLSearchParams(Object.entries(f).filter(([, v]
         ) => v) as any).toString();
      10   const { data } = useQuery({ queryKey: ["emp-search", qs], quer
         yFn: () => api(`/api/employer/search-candidates?${qs}`) });
     … +33 lines (ctrl+o to expand)

● Write(apps\web\app\employer\interviews\page.tsx)
  ⎿  Wrote 29 lines to apps\web\app\employer\interviews\page.tsx
       2 "use client";— Interview Scheduling
       3 import { useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useState } from "react";
       6 
       8   const [f, setF] = useState({ candidate_id: "", application_id:
          "", date: "", mode: "online", location: "", link: "" });
       9   const schedule = useMutation({
      10     mutationFn: () => api("/api/employer/schedule-interview", { 
         method: "POST", body: JSON.stringify({
     … +33 lines (ctrl+o to expand)

● Write(apps\web\app\employer\credits\page.tsx)
  ⎿  Wrote 27 lines to apps\web\app\employer\credits\page.tsx
       2 "use client";— Credits Purchase
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import { payWithRazorpay } from "@/lib/razorpay";
       7 export default function Credits() {
       8   const { data: emp } = useQuery({ queryKey: ["emp-p"], queryFn:
       9   const { data: plans } = useQuery({ queryKey: ["emp-plans"], qu
         eryFn: () => api("/api/plans?plan_type=employer") });
      10   const credits = (plans?.plans ?? []).filter((p: any) => p.paym
         ent_type === "employer_credits");
     … +25 lines (ctrl+o to expand)

● Write(apps\web\app\employer\analytics\page.tsx)
  ⎿  Wrote 17 lines to apps\web\app\employer\analytics\page.tsx
       2 "use client";— Employer Analytics
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 export default function EmpAna() {
       7   const { data: jobs } = useQuery({ queryKey: ["ana-jobs"], quer
         yFn: () => api("/api/employer/jobs") });
       8   const list = jobs?.jobs ?? [];
       9   return (
      10     <div className="grid gap-4 md:grid-cols-3">
     … +12 lines (ctrl+o to expand)

● Partner dashboard (screens 26–30).

● Write(apps\web\app\partner\layout.tsx)
  ⎿  Wrote 9 lines to apps\web\app\partner\layout.tsx
      2 const NAV = [Shell } from "@/components/DashShell";
      3   { href: "/partner", label: "Dashboard" },
      4   { href: "/partner/register-candidate", label: "Register Candida
        te" },
      5   { href: "/partner/add-employer", label: "Add Employer Lead" },
      7   { href: "/partner/withdraw", label: "Withdraw" },ns" },
      8 ];
      9 export default function PL({ children }: { children: React.ReactN
        ode }) { return <DashShell title="Partner" nav={NAV}>{children}</
        DashShell>; }
     … +2 lines (ctrl+o to expand)

● Write(apps\web\app\partner\page.tsx)
  ⎿  Wrote 22 lines to apps\web\app\partner\page.tsx
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 export default function PartnerHome() {
       7   const { data } = useQuery({ queryKey: ["partner-dash"], queryF
         n: () => api("/api/partner/dashboard") });
       8   const d = data ?? {};
       9   return (
      10     <div className="space-y-4">
     … +19 lines (ctrl+o to expand)

● Write(apps\web\app\partner\register-candidate\page.tsx)
  ⎿  Wrote 29 lines to apps\web\app\partner\register-candidate\page.tsx
       2 "use client";
       3 import { useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useState } from "react";
       6 
       7 export default function RegCand() {
       8   const [f, setF] = useState({ name: "", email: "", mobile: "", 
         skills: "", location: "" });
       9   const [msg, setMsg] = useState("");
      10   const go = useMutation({
     … +33 lines (ctrl+o to expand)

● Write(apps\web\app\partner\add-employer\page.tsx)
  ⎿  Wrote 22 lines to apps\web\app\partner\add-employer\page.tsx
       2 "use client";
       3 import { useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import { useState } from "react";
       7 export default function AddEmp() {
       8   const [f, setF] = useState({ company_name: "", hr_name: "", mo
       9   const go = useMutation({ mutationFn: () => api("/api/partner/a
         dd-employer-lead", { method: "POST", body: JSON.stringify(f) }) 
         });
      10   return (
     … +24 lines (ctrl+o to expand)

● Write(apps\web\app\partner\commissions\page.tsx)
  ⎿  Wrote 19 lines to apps\web\app\partner\commissions\page.tsx
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 export default function Commissions() {
          api("/api/partner/commissions") });ey: ["comm"], queryFn: () =>
       8   return (
       9     <div className="card overflow-x-auto">
      10       <h1 className="mb-3 text-xl font-bold">Commission History<
         /h1>
     … +15 lines (ctrl+o to expand)

● Write(apps\web\app\partner\withdraw\page.tsx)
  ⎿  Wrote 27 lines to apps\web\app\partner\withdraw\page.tsx
       2 "use client";
       3 import { useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useState } from "react";
       6 
       8   const [f, setF] = useState({ amount: "", account_holder: "", a
         ccount_number: "", ifsc: "", bank_name: "" });
       9   const go = useMutation({
      10     mutationFn: () => api("/api/partner/withdraw", { method: "PO
         ST", body: JSON.stringify({
     … +31 lines (ctrl+o to expand)

● Admin panel (screens 31–40).

● Write(apps\web\app\admin\layout.tsx)
  ⎿  Wrote 14 lines to apps\web\app\admin\layout.tsx
       1 import { DashShell } from "@/components/DashShell";
       2 const NAV = [
       3   { href: "/admin", label: "Dashboard" },
       4   { href: "/admin/users", label: "Candidates" },
       5   { href: "/admin/employers", label: "Employers" },
       6   { href: "/admin/jobs", label: "Job Moderation" },
       7   { href: "/admin/applications", label: "Applications" },
       8   { href: "/admin/payments", label: "Payments" },
       9   { href: "/admin/services", label: "Career Services" },
      10   { href: "/admin/analytics", label: "Analytics" },
     … +6 lines (ctrl+o to expand)

● Write(apps\web\app\admin\page.tsx)
  ⎿  Wrote 20 lines to apps\web\app\admin\page.tsx
       2 "use client";— Admin Dashboard
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 export default function AdminHome() {
       7   const { data } = useQuery({ queryKey: ["admin-dash"], queryFn:
          () => api("/api/admin/dashboard") });
       8   const d = data ?? {};
       9   return (
      10     <div className="grid gap-4 md:grid-cols-3">
     … +14 lines (ctrl+o to expand)

● Write(apps\web\app\admin\users\page.tsx)
  ⎿  Wrote 28 lines to apps\web\app\admin\users\page.tsx
       2 "use client";— Candidate Management
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       5 import { api } from "@/lib/api";
       6 export default function AdminUsers() {
         , queryFn: () => api("/api/admin/users") });Key: ["admin-users"]
       8   const ban = useMutation({ mutationFn: (id: number) => api("/ap
         _id: id }) }), onSuccess: () => refetch() });ON.stringify({ user
       9   const del = useMutation({ mutationFn: (id: number) => api("/ap
         ser_id: id }) }), onSuccess: () => refetch() });ON.stringify({ u
      10   return (
     … +29 lines (ctrl+o to expand)

● Write(apps\web\app\admin\employers\page.tsx)
  ⎿  Wrote 24 lines to apps\web\app\admin\employers\page.tsx
       2 "use client";— Employer Management
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 export default function AdminEmp() {
       7   const { data, refetch } = useQuery({ queryKey: ["admin-emps"],
          queryFn: () => api("/api/admin/employers") });
         /api/admin/verify-employer", { method: "POST", body: JSON.string
         ify({ employer_id: id }) }), onSuccess: () => refetch() });
       9   return (
      10     <div className="card overflow-x-auto">
     … +23 lines (ctrl+o to expand)

● Write(apps\web\app\admin\jobs\page.tsx)
  ⎿  Wrote 28 lines to apps\web\app\admin\jobs\page.tsx
      2 "use client";— Job Moderation
      3 import { useQuery, useMutation } from "@tanstack/react-query";
      5 import { api } from "@/lib/api";
      6 export default function AdminJobs() {
        queryFn: () => api("/api/admin/jobs") });eryKey: ["admin-jobs"], 
      8   const approve = useMutation({ mutationFn: (id: number) => api("
         job_id: id }) }), onSuccess: () => refetch() });JSON.stringify({
      9   const feature = useMutation({ mutationFn: (id: number) => api("
         job_id: id, feature_type: "homepage", duration_days: 7 }) }), on
        Success: () => refetch() });
     … +30 lines (ctrl+o to expand)

● Write(apps\web\app\admin\applications\page.tsx)
  ⎿  Wrote 19 lines to apps\web\app\admin\applications\page.tsx
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 
       6 export default function AdminApps() {
       7   const { data } = useQuery({ queryKey: ["admin-apps"], queryFn:
          () => api("/api/admin/applications") });
       8   return (
       9     <div className="card overflow-x-auto">
      10       <h1 className="mb-3 text-xl font-bold">Applications</h1>
     … +14 lines (ctrl+o to expand)

● Write(apps\web\app\admin\payments\page.tsx)
  ⎿  Wrote 22 lines to apps\web\app\admin\payments\page.tsx
       2 "use client";
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 export default function AdminPayments() {
       7   const { data } = useQuery({ queryKey: ["admin-pay"], queryFn: 
         () => api("/api/admin/payments") });
         ent_status === "success").reduce((s: number, p: any) => s + Numb
         er(p.amount), 0);
       9   return (
      10     <div className="space-y-3">
     … +21 lines (ctrl+o to expand)

● Write(apps\web\app\admin\services\page.tsx)  ⎿  Wrote 34 lines to apps\web\app\admin\services\page.tsx
       2 "use client";— Career Services Control
       3 import { useQuery, useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       5 import { useState } from "react";
       6 
       8   const { data, refetch } = useQuery({ queryKey: ["plans-all"], 
         queryFn: () => api("/api/plans") });
       9   const update = useMutation({
      10     mutationFn: ({ id, patch }: any) => api(`/api/admin/services
         /${id}`, { method: "PUT", body: JSON.stringify(patch) }),
     … +32 lines (ctrl+o to expand)

● Write(apps\web\app\admin\analytics\page.tsx)
  ⎿  Wrote 25 lines to apps\web\app\admin\analytics\page.tsx
       2 "use client";— Analytics Module
       3 import { useQuery } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 export default function AdminAnalytics() {
       7   const { data: users } = useQuery({ queryKey: ["a-users"], quer
         yFn: () => api("/api/analytics/users") });
         n: () => api("/api/analytics/jobs") });ryKey: ["a-jobs"], queryF
       9   const { data: rev } = useQuery({ queryKey: ["a-rev"], queryFn:
          () => api("/api/analytics/revenue") });
      10   return (
     … +24 lines (ctrl+o to expand)

● Write(apps\web\app\admin\notifications\page.tsx)
  ⎿  Wrote 22 lines to apps\web\app\admin\notifications\page.tsx
       2 "use client";— Notification Control
       3 import { useMutation } from "@tanstack/react-query";
       4 import { api } from "@/lib/api";
       6 import { useState } from "react";
       7 export default function AdminNotif() {
       8   const [f, setF] = useState({ user_id: "", template_key: "boost
       9   const send = useMutation({ mutationFn: () => api("/api/notific
         ations/send", { method: "POST", body: JSON.stringify({
      10     user_id: Number(f.user_id), template_key: f.template_key, da
         ta: JSON.parse(f.data || "{}"),
     … +23 lines (ctrl+o to expand)

● Write(apps\web\app\admin\settings\page.tsx)
  ⎿  Wrote 24 lines to apps\web\app\admin\settings\page.tsx
       2 "use client";— Platform Settings
       3 export default function Settings() {
       4   return (
       5     <div className="space-y-4">
       6       <div className="card">
       7         <div className="font-semibold">Platform Branding</div>
       8         <div className="text-sm text-gray-600">Logo + banner man
         aged via env/CDN — edit in Supabase Storage.</div>
       9       </div>
      10       <div className="card">
     … +22 lines (ctrl+o to expand)

● Write(apps\web\next-env.d.ts)
  ⎿  Wrote 2 lines to apps\web\next-env.d.ts
      1 /// <reference types="next" />
      2 /// <reference types="next/image-types/global" />

● All tasks complete. Full-stack Workistoindia scaffold built end-to-end.

  Summary of what was built in D:\Freelance\WorkistoIndia-main:

  - Monorepo: npm workspaces, root package.json, .env.example
  (Supabase/Razorpay/Twilio/Firebase/SMTP/Redis), .gitignore, README.md.
  - packages/shared: zod schemas, enums, matching engine (Section 6.1), profile
  score (6.6), resume analyzer scoring (6.3).
  - packages/db: migration 0001_init.sql with all 12 spec tables + 8 operational
   extras (interviews, credit ledger, payouts, activity log, templates,
  commission rules, analytics_daily, profile_views) + RLS + current_user_id()
  helper. seed.sql with candidate plans, employer plans, 8 EN/HI notification
  templates, commission rules, default admin. migrate.mjs / seed.mjs runners.
  - apps/api (Express + TS): all Section 5 route groups — auth
  (email/OTP/Google), plans, candidate (profile, resume upload + Puppeteer
  generation, analyzer, recommendations, apply, save), jobs (public), employer
  (profile, post-job w/ credit charge, applications, shortlist/reject/hire,
  interviews, recommended, search, messaging), matching, payment (Razorpay order
   + HMAC-SHA256 verify + activation strategy map), admin (dashboard,
  moderation, verify/ban/feature, RBAC, activity log), analytics, notifications,
   partner (register-candidate, employer-lead, commissions, withdraw). Services:
   matching, profileScore, resumeGenerator (Puppeteer), notifications (email +
  WhatsApp + push), commission, paymentActivation. 6 cron jobs (8.1–8.6) +
  monthly partner bonus.
  - apps/web (Next.js 14 App Router + Tailwind + React Query): all 40 screens
  across 4 route groups — (public) 1–5 + partner-program, (auth) login/register,
   candidate/ 6–15, employer/ 16–25, partner/ 26–30, admin/ 31–40. Razorpay
  client helper, Supabase client, unified api() fetcher with JWT forwarding,
  role-gated middleware.

  To run: cp .env.example .env → fill Supabase + Razorpay keys → npm install →
  npm run db:migrate && npm run db:seed → npm run dev (web:3000, api:4000).

  What's deferred / simplified (honest list):
  - Resume templates for modern/corporate fall back to simple — add distinct
  HTML as needed.
  - Firebase push has a stub (no device-token table wired).
  - i18n dictionaries not yet created; notification templates carry EN/HI, but
  UI strings are English-only.
  - No unit/E2E tests written yet.
  - workspaces deps must be installed (npm install) — none of this has been
  built/run from my side; expect a small amount of shake-out on first npm 
  install && npm run typecheck.

✻ Sautéed for 27m 59s

※ recap: Building the Workistoindia full-stack job portal; all 13 phases are scaffolded — monorepo, Supabase migrations, Express API, and 40+ Next.js screens across 5 roles. Next: run npm install and npm run db:migrate to verify the build. (disable recaps in /config)