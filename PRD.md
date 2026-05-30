# Workistoindia — Product Requirements Document (PRD)

**Version:** 1.0
**Last Updated:** 2026-04-16
**Owner:** Vaibhav (vaatun)
**Source Documents:** [context.md](context.md) (spec), [discussion.md](discussion.md) (build log)

---

## 1. Product Summary

Workistoindia is a full-stack job portal for the Indian market that connects job seekers (candidates) with employers via an AI-powered matching engine. The platform layers ATS resume tooling, a credit-based hiring system for employers, multi-channel notifications (Email + WhatsApp + Push), and a commission-driven partner network on top of a standard apply/hire flow.
It is similar to WorkIndia but our workistoindia is full web version and It is mobile, desktop and tablet size friendly

**Primary goals**
- Help candidates find relevant jobs faster via AI matching + resume tools.
- Give employers a credit-driven, AI-assisted hiring funnel.
- Generate revenue from candidate premium services, employer credits, and featured listings.
- Build a partner channel (cyber cafés, Jan Seva Kendras, BD reps) that grows the user base on commission.

**Target Market:** India — Hindi + English UI, INR pricing, mobile-first, WhatsApp-native notifications.

**Tech Stack**
- Frontend: Next.js 14 (App Router) + TypeScript + Tailwind + React Query + next-intl (EN/HI)
- Backend: Node.js + Express + TypeScript + zod
- DB / Auth / Storage: Supabase (Postgres + Auth + Storage + RLS)
- Queue / Cron: BullMQ + Redis + node-cron
- Payments: Razorpay (HMAC-SHA256 verify)
- Notifications: Nodemailer (SMTP), Twilio/WATI (WhatsApp), Firebase Admin SDK (push)
- Resume parsing: pdf-parse; generation: Puppeteer (HTML → PDF)

**User Roles:** `candidate`, `employer`, `admin`, `registration_partner`, `bd_partner`.

---

## 2. Status Legend

| Symbol | Meaning |
|---|---|
| ✅ | Built & verified |
| 🔶 | Partial / stubbed |
| ❌ | Not built |
| 🔮 | Future / Phase 2+ |

---

## 3. Phase Overview

| # | Phase | Focus | Status |
|---|---|---|---|
| 0 | Foundation | Monorepo, env, DB schema, RLS, seeds | ✅ |
| 1 | Auth & Identity | Email/Password, OTP, Google OAuth, role sync | ✅ |
| 2 | Candidate MVP | Profile, resume upload/analyze/generate, apply | ✅ |
| 3 | Employer MVP | Company profile, post job, applications, hire | ✅ |
| 4 | AI Matching Engine | Rule-based scoring (40/25/20/10/5) | ✅ |
| 5 | Payments & Monetization | Razorpay, plans, credits, boosts, featured | ✅ |
| 6 | Notifications | Email + WhatsApp + Push (3-channel) | ✅ |
| 7 | Background Jobs & Triggers | 6 cron jobs + 2 Postgres triggers | ✅ |
| 8 | Partner Program | Reg + BD partners, commissions, withdrawals | ✅ |
| 9 | Admin Panel | 10 admin screens, RBAC, moderation, exports | ✅ |
| 10 | Analytics & Reporting | KPIs, trends, funnel, revenue, CSV | ✅ |
| 11 | Localization (i18n) | Hindi + English UI, locale switcher | ✅ |
| 12 | Testing & QA | Unit (vitest) + E2E (Playwright) | 🔶 |
| 13 | Hardening & Future | Semantic NLP matching, mobile app, scale | 🔮 |

---

## Phase 0 — Foundation

**Goal:** Repo, environment, database schema, and developer ergonomics.

### Scope
- npm workspaces monorepo: `apps/web`, `apps/api`, `packages/shared`, `packages/db`.
- Root `package.json`, `.env.example`, `.gitignore`, `README.md`.
- DB migration `0001_init.sql` — all 12 spec tables + 8 operational extras:
  - Spec tables: `users`, `candidate_profiles`, `employers`, `jobs`, `applications`, `resumes`, `payments`, `plans`, `notifications`, `profile_boosts`, `job_features`, `partner_commissions`.
  - Extras: `saved_jobs`, `interviews`, `employer_credit_ledger`, `partner_payouts`, `admin_activity_log`, `notification_templates`, `commission_rules`, `analytics_daily`, `profile_views`.
- Row Level Security (RLS) on every user-owned table; service-role bypass for the API.
- Seed data: candidate plans, employer plans, 8 EN/HI notification templates, commission rules, default admin user.

### Acceptance Criteria
- `npm install` succeeds at repo root.
- `npm run db:migrate && npm run db:seed` applies cleanly to a fresh Supabase project.
- `npm run typecheck` passes across all 3 workspaces.
- Non-owner cannot read/write another user's rows (RLS test).

**Status:** ✅ Complete.

---

## Phase 1 — Authentication & Identity

**Goal:** Three login pathways and a single source of truth for user identity.

### Scope
- Email + Password registration & login (Supabase Auth).
- Mobile OTP (`signInWithOtp` → SMS) — register & login.
- Google OAuth via `signInWithOAuth({ provider: 'google' })` + `/callback` page.
- `POST /api/auth/sync` — verifies the Supabase JWT and ensures a `public.users` row exists; creates role-scoped profile rows on first sync.
- Role-based middleware: `requireRole('candidate' | 'employer' | 'admin' | 'registration_partner' | 'bd_partner')`.
- Web middleware (`apps/web/middleware.ts`) gates `/candidate`, `/employer`, `/partner`, `/admin` route prefixes.
- Partner referral codes captured at registration → write to `users.referred_by`.

### Acceptance Criteria
- All 3 flows return a Supabase session and a synced `public.users` row.
- Role on the JWT propagates to `req.authUser.role` in Express.
- Admin-only routes return 403 for non-admins.

**Status:** ✅ Complete.

---

## Phase 2 — Candidate MVP

**Goal:** A candidate can build a profile, manage a resume, find jobs, and apply.

### Scope
**Screens (10):**
1. Candidate Dashboard
2. Profile Editor (skills, experience, education, locations, salary expectations)
3. Resume — Upload & Generate (Simple / Modern / Corporate templates → Puppeteer → PDF → Supabase Storage)
4. Resume Analyzer (score breakdown, missing keywords, suggestions)
5. Recommended Jobs (AI-matched)
6. Applications Tracker (Applied → Viewed → Shortlisted → Hired/Rejected)
7. Saved Jobs
8. Profile Booster (Razorpay-backed paid visibility)
9. Notifications Inbox
10. Candidate Analytics (profile views, application funnel)

**API Routes:** `/api/candidate/profile`, `/upload-resume`, `/generate-resume`, `/analyze-resume`, `/recommended-jobs`, `/applications`, `/save-job`, `/apply-job`, `/saved-jobs`.

**Services**
- `resumeAnalyzerService.analyze(buffer)` — pdf-parse + 30/20/20/15/15 keyword/section/length/format/contact scoring.
- `resumeGeneratorService.generate(profile, template)` — Puppeteer renders distinct HTML templates.
- `profileScoreService.recalc(candidateId)` — Section 6.6 weights; auto on profile save.

### Acceptance Criteria
- Candidate registers → completes profile → uploads resume → analyzer returns score + suggestions.
- Generate flow produces 3 visually distinct PDFs (simple, modern two-column, corporate sidebar).
- Apply to job → row appears in `applications`; status transitions reflected in tracker.
- Profile score auto-updates on every profile save.

**Status:** ✅ Complete.

---

## Phase 3 — Employer MVP

**Goal:** An employer can register, get verified, post jobs, and manage hiring end-to-end.

### Scope
**Screens (10):**
1. Employer Dashboard (KPIs, active jobs, credits)
2. Company Profile (name, industry, website, logo, location, description)
3. Post Job (deducts 1 credit on post)
4. Job Management (active / closed / featured)
5. Applications Management (per job: Applied → Viewed → Shortlisted → Rejected → Hired)
6. AI Recommended Candidates (per job; respects boost order)
7. Candidate Search (skills, location, experience filters)
8. Interview Scheduling (online / offline; date, link or location)
9. Credits Purchase (Razorpay)
10. Employer Analytics (per-job application/funnel KPIs)

**API Routes:** `/api/employer/profile`, `/jobs`, `/jobs/:id/close`, `/applications`, `/applications/:id/action`, `/recommended-candidates/:job_id`, `/search-candidates`, `/schedule-interview`.

**Business Logic**
- `creditsService.charge(employerId, 1, 'job_post')` — atomic decrement on post; refund hook if admin rejects.
- Boost ordering: candidate searches use `ORDER BY boost_status DESC, profile_score DESC`.
- Job goes live as `status='active'` only after admin approval.
- Verification badge driven by `employers.verification_status`.

### Acceptance Criteria
- Employer registers → admin verifies → buys credits → posts job → credit deducted → admin approves → job listed publicly.
- Applications inflow appears in employer's dashboard; shortlist / reject / hire updates status.
- Interview row created on schedule; candidate notified.

**Status:** ✅ Complete.

---

## Phase 4 — AI Matching Engine (Rule-Based, Phase 1)

**Goal:** Score candidate ↔ job fit deterministically; power both `/recommended-jobs` and `/recommended-candidates`.

### Scope
- Formula (max 100):
  - Skills overlap: **40**
  - Experience match: **25**
  - Location proximity: **20**
  - Salary fit: **10**
  - Profile completeness: **5**
- Implementation in `packages/shared/src/matching.ts` (pure, unit-testable).
- Re-used on both sides of the matrix (candidate→jobs, job→candidates).

### Acceptance Criteria
- Unit tests cover known input → expected score (skills overlap, exp band, location exact/region/distant, salary in/out band).
- Recommendations endpoint returns top-N sorted by `match_score` desc.
- Boosted profiles surface above unboosted at equal score.

**Status:** ✅ Complete (6 unit tests passing).

**Phase 2 Upgrade (🔮):** Sentence-transformer / NLP semantic match between resume text and JD.

---

## Phase 5 — Payments & Monetization

**Goal:** Razorpay-backed, plans-driven monetization for candidate services, employer credits, profile boosts, and featured jobs.

### Scope
- All amounts read from the `plans` table — **never hardcoded**.
- Payment types: `candidate_service`, `employer_credits`, `profile_boost`, `featured_job`.
- Razorpay flow:
  1. `POST /api/payment/create-order` — creates order + writes `payments` row (status=pending).
  2. Client opens Razorpay checkout.
  3. `POST /api/payment/verify` — HMAC-SHA256 signature verification → marks `payments.payment_status='success'` → calls `paymentActivation.activateAfterPayment(pay)`.
- Strategy map (`paymentActivation.ts`):
  - `employer_credits` → increment `employers.credits`, write `employer_credit_ledger`.
  - `profile_boost` → upsert `profile_boosts` (level + expires_at).
  - `featured_job` → insert `job_features`.
  - `candidate_service` → unlock service flag on user.

### Acceptance Criteria
- Razorpay test-mode checkout completes; webhook-less verify path succeeds.
- Each `payment_type` triggers correct side-effect (verified via DB inspection).
- Bad signature → 400, no activation.

**Status:** ✅ Complete.

---

## Phase 6 — Notifications (3-Channel)

**Goal:** Every important event fans out to Email + WhatsApp + Push.

### Scope
- **Email:** Nodemailer (SMTP).
- **WhatsApp:** Twilio / WATI API.
- **Push:** Firebase Admin SDK (multicast + invalid-token pruning).
- `notification_templates` table — bilingual (EN/HI) bodies + channel mask.
- `device_tokens` table — `(user_id, token, platform)`.
- `POST /api/notifications/register-token` + `DELETE /token`.
- Unified `notificationService.sendTemplated(userId, templateKey, data)` — fan-out + writes `notifications` row.
- Seed templates: `welcome`, `job_alert`, `application_received`, `application_shortlisted`, `interview_scheduled`, `boost_expiring`, `payment_success`, `partner_commission`.

### Acceptance Criteria
- Test send fires all 3 channels; failures in one don't block the others.
- Inbox UI lists notifications; mark-read works.
- Locale-respecting body selection (EN vs HI).

**Status:** ✅ Complete.

---

## Phase 7 — Background Jobs & Event Triggers

**Goal:** Time- and event-driven workflows that keep the platform alive between user actions.

### Scope
**Cron jobs (`apps/api/src/jobs/index.ts`):**
1. `jobAlertCron` — hourly; new jobs → matched candidates → notify.
2. `boostExpiryCron` — daily 00:00; deactivate expired boosts.
3. `employerInactivityCron` — daily; nudge employers who haven't logged in.
4. `dailyAnalyticsAggregator` — 01:00; populate `analytics_daily`.
5. `monthlyPartnerBonus` — 1st of month; apply partner tier bonuses.1

**Postgres triggers (`0002_device_tokens_and_triggers.sql`):**
6. `boost_upsell` — on `profile_views` insert → HMAC-signed call to `/api/internal/boost-upsell` → enqueue notification.
7. `application_status_hook` — on `applications.application_status` update → same webhook pattern → notify candidate.

**Internal route guard:** `/api/internal/*` requires HMAC over raw body (preserved via middleware).

### Acceptance Criteria
- Each cron has a manual `/api/admin/jobs/run/:key` endpoint that exercises it.
- Inserting a profile view → candidate gets upsell notification.
- Updating application status → candidate gets status change notification.

**Status:** ✅ Complete.

---

## Phase 8 — Partner Program

**Goal:** Two partner roles bring users in and earn commissions per qualifying event.

### Scope
**Roles**
- `registration_partner` — cyber cafés / Jan Seva Kendras; register candidates.
- `bd_partner` — field sales; bring employer accounts.

**Screens (5):** Dashboard, Register Candidate, Add Employer Lead, Commission History, Withdraw.

**Events & rates** (configurable in `commission_rules`, not code):
- Candidate registers via partner referral → flat fee.
- Candidate buys premium service → % of plan price.
- Employer signs up via BD lead → flat fee.
- Employer buys credits → % of package.
- Hire confirmed via partner-sourced candidate → % of (offered) salary.

**Withdrawals:** `partner_payouts` table; admin approves and exports for bank transfer.

**Bonus engine:** monthly cron evaluates totals and adds tier-based bonus.

### Acceptance Criteria
- Partner registers → gets referral link/code.
- Qualifying event → commission row created with correct amount.
- Withdraw request → status transitions through `requested → approved → paid`.

**Status:** ✅ Complete.

---

## Phase 9 — Admin Panel

**Goal:** Full operational control for the platform owner.

### Scope
**Screens (10):**
1. Admin Dashboard (live KPIs)
2. Candidate Management (ban / delete / view)
3. Employer Management (verify / unverify)
4. Job Moderation (approve / reject / feature)
5. Applications Overview
6. Payments (filters, totals, CSV export)
7. Career Services Control (edit plans, prices, active flags)
8. Analytics Module (charts via Recharts)
9. Notification Control (template picker + multi-user targeting)
10. Platform Settings

**Cross-cutting**
- RBAC sub-roles: `super_admin`, `moderator`, `support`.
- Every admin mutation writes a row in `admin_activity_log`.
- CSV export endpoints per data table.

### Acceptance Criteria
- Verifying an employer flips `verification_status='verified'`; badge appears on public listing.
- Approving a job sets `status='active'`; rejecting refunds the credit.
- Featuring a job inserts `job_features` and surfaces it on the homepage.
- Plans table edits reflect immediately on `/services` and `/employers` pages.

**Status:** ✅ Complete.

---

## Phase 10 — Analytics & Reporting

**Goal:** Self-serve answers to "how is the platform doing" for admin, employers, and candidates.

### Scope
**Endpoints (admin)**
- `GET /api/analytics/summary` — top-line KPIs.
- `GET /api/analytics/revenue/by-type` — split by `payment_type`.
- `GET /api/analytics/revenue/by-month` — monthly trend.
- `GET /api/analytics/top-jobs` — by application count.
- `GET /api/analytics/funnel` — applied → shortlisted → hired.
- All accept `from`, `to`, or `days` range parameters.

**Per-role analytics dashboards**
- Candidate: profile views, application status mix.
- Employer: per-job KPIs.
- Admin: 6 Recharts charts (line/bar) over `analytics_daily`.

### Acceptance Criteria
- Charts render with real data after `dailyAnalyticsAggregator` has run.
- CSV exports respect the active filter.

**Status:** ✅ Complete.

---

## Phase 11 — Localization (Hindi + English)

**Goal:** Full UI bilingualism with a one-click switcher.

### Scope
- `next-intl` integration: `messages/en.json`, `messages/hi.json` (~80 keys).
- `lib/locale.ts` + cookie-backed `setLocale` server action.
- `<NextIntlClientProvider>` injected in root layout.
- `LanguageSwitcher` in `SiteHeader`.
- Notification templates carry `body_en` / `body_hi`; sender selects by `users.locale`.

### Acceptance Criteria
- Switching to Hindi swaps nav, footer, and login page strings without reload.
- Notification text matches user's preferred locale.

**Status:** ✅ Complete (UI bilingual scope; deeper screens English-first by design).

---

## Phase 12 — Testing & QA

**Goal:** Catch regressions in the matching/scoring math and the candidate happy path.

### Scope
- **Unit (vitest):**
  - `packages/shared/src/__tests__/matching.test.ts` (6 tests)
  - `packages/shared/src/__tests__/scoring.test.ts` (8 tests)
  - Total: 14 tests, all green.
- **E2E (Playwright):**
  - `e2e/candidate-flow.spec.ts` — register → profile → apply → see status.

### Outstanding
- 🔶 Employer E2E (post-job → credit → approve → hire).
- 🔶 Partner E2E (register candidate → commission row → withdraw).
- 🔶 Admin E2E (verify employer, approve job, feature job, CSV export).
- 🔶 RLS-bypass test against Supabase.
- 🔶 Razorpay test-mode payment E2E.

### Acceptance Criteria
- `npm test` is green in CI.
- Playwright candidate suite green against a seeded local stack.

**Status:** 🔶 Foundation in place; coverage to be expanded.

---

## Phase 13 — Hardening & Future Roadmap (🔮)

Deliberately out of v1 scope; tracked for prioritization.

| Item | Description |
|---|---|
| Semantic matching | Sentence-transformer / NLP scoring of resume vs JD (Phase 2 of matching). |
| Python resume parser | Optional PyPDF + spaCy microservice (spec mentions as alternative). |
| Mobile app | React Native or PWA push wrapper for candidates. |
| Offline interview kit | Cyber-café partner mode for assisted application. |
| Bulk-employer onboarding | CSV import + pre-verified-by-BD-partner workflow. |
| Resume builder wizard | Step-by-step builder for first-time job seekers (lower barrier than upload). |
| Recommendation explanation | "Why this match?" surface per recommended job. |
| Anti-fraud | Job/employer fraud detection + automated flags for admin review. |
| Bank-transfer payouts | Direct bank API integration for `partner_payouts` (currently CSV-export). |
| Observability | Sentry + structured logs + Grafana dashboards. |
| Load & scale | Read replicas, BullMQ tuning, Redis cluster, CDN for resume PDFs. |

---

## 4. Cross-Cutting Non-Functional Requirements

### Security
- All non-public routes JWT-authenticated; admin routes role-gated.
- RLS on all user-owned tables; service-role key never exposed client-side.
- Razorpay HMAC-SHA256 signature verification on every payment confirm.
- File upload: mime + size validation; virus-scan stub; resumes stored in private bucket with signed URLs.
- Rate limiting on `/auth/*` and `/payment/*`.
- Internal webhook routes require HMAC over raw body.
- No password storage in `public.users` (Supabase Auth handles it).

### Performance
- All list endpoints paginated; default page size 20.
- Candidate search uses `boost_status DESC, profile_score DESC` index.
- React Query 30s `staleTime` cuts refetch chatter.

### Mobile-First UX
- All screens responsive Tailwind layouts.
- Candidates primarily mobile — forms and CTAs sized for thumb.

### Reliability
- Notification fan-out is best-effort: one channel failing does not block others.
- Cron failures are logged but don't crash the API process.
- Payment activation is idempotent — replaying a verify with the same `razorpay_payment_id` is a no-op.

### Compliance / Data
- INR pricing only.
- No PAN/Aadhaar storage in v1.
- User data deletion supported via admin action (soft delete → 30-day purge).

---

## 5. Critical Constraints

1. **Pricing is data-driven.** All prices come from the `plans` table. Hardcoded prices in code or UI are a P0 bug.
2. **Mobile-first.** Anything that breaks on a 360px viewport is a P1.
3. **Bilingual notifications.** Every template must have an `_en` and `_hi` body.
4. **Credit gating.** No job post without ≥1 credit. Refund on admin rejection. Atomic only.
5. **Boost ordering.** Candidate-search ranking must respect boosts everywhere employer-side.
6. **Admin moderation gate.** New jobs default to `pending`. Public listings only show `active`.

---

## 6. Open Questions / Decisions Needed

| # | Question | Decision Owner | Status |
|---|---|---|---|
| 1 | Production Supabase project name & region? | Vaibhav | Open |
| 2 | Razorpay live keys & merchant account ownership? | Vaibhav | Open |
| 3 | WhatsApp provider — Twilio vs WATI? (impacts pricing & template approval) | Vaibhav | Open |
| 4 | SMS / OTP provider for production (Supabase ships dev SMS only)? | Vaibhav | Open |
| 5 | Domain & SSL setup. | Vaibhav | Open |
| 6 | Admin onboarding — who beyond the founder gets `super_admin`? | Vaibhav | Open |
| 7 | Resume PDF retention — store forever or expire? | Vaibhav | Open |

---

## 7. Glossary

| Term | Meaning |
|---|---|
| **Boost** | Paid candidate visibility — surfaces profile higher in employer searches for N days. |
| **Credit** | Employer currency — 1 credit = 1 job post. |
| **Featured Job** | Paid employer listing on homepage / category top. |
| **Match Score** | 0–100 number from the rule-based engine; primary sort key in recommendations. |
| **Profile Score** | 0–100 number measuring candidate profile completeness. |
| **Registration Partner** | Cyber café / Jan Seva Kendra registering candidates for commission. |
| **BD Partner** | Field sales rep onboarding employer accounts for commission. |
| **RLS** | Postgres Row-Level Security — DB-side enforcement of "owner-only" reads/writes. |

---

## 8. Source-of-Truth Files

| Concern | Location |
|---|---|
| DB schema | [packages/db/migrations/0001_init.sql](packages/db/migrations/0001_init.sql), [0002_device_tokens_and_triggers.sql](packages/db/migrations/0002_device_tokens_and_triggers.sql) |
| Plans / commissions / templates seed | [packages/db/seed.sql](packages/db/seed.sql) |
| Matching engine | [packages/shared/src/matching.ts](packages/shared/src/matching.ts) |
| Resume / profile scoring | [packages/shared/src/scoring.ts](packages/shared/src/scoring.ts) |
| Zod schemas | [packages/shared/src/schemas.ts](packages/shared/src/schemas.ts) |
| API routes | [apps/api/src/routes/](apps/api/src/routes/) |
| Cron jobs | [apps/api/src/jobs/index.ts](apps/api/src/jobs/index.ts) |
| Payment activation strategies | [apps/api/src/services/paymentActivation.ts](apps/api/src/services/paymentActivation.ts) |
| Notifications service | [apps/api/src/services/notifications.ts](apps/api/src/services/notifications.ts) |
| i18n messages | [apps/web/messages/en.json](apps/web/messages/en.json), [apps/web/messages/hi.json](apps/web/messages/hi.json) |
| Web screens | [apps/web/app/](apps/web/app/) |
