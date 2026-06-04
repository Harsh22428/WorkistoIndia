# PRD — WorkistoIndia Pricing & Plans (v2)

**Status:** Draft for implementation
**Author:** Engineering
**Date:** 2026-06-04
**Scope:** Web app (`apps/web`), API (`apps/api`), DB (`packages/db`), shared types (`packages/shared`)

---

## 1. Goal

Replace the current credit-pack pricing with the **two new, fully separate plan families** the founder finalised:

- **Candidate (Employee) Plans** — Free, ₹99, ₹249, ₹599, ₹999.
- **Employer Plans** — Free, ₹249 (Basic), ₹599 (Standard), ₹1149 (Most Popular), ₹1749 (Smart Choice), ₹2499 (Corporate Choice), and **Assisted Hiring (Contact Us)**.

### Hard requirements from the founder
1. **The two plan families are completely separate. There is NO communication or shared state between the employee and employer sides** — separate UI, separate API surfaces, separate credit ledgers. (The DB already separates `candidate_credit_ledger` from `employer_credit_ledger`, and `plan_type` is an enum of `candidate | employer`. We keep that wall.)
2. **Employer plans have NO validity / expiry.** Remove the `duration` concept from all employer plans. Entitlements (job posts, applications, unlocks, credits) persist until consumed.
3. The **Basic ₹249 employer plan is "Free for a limited time / for certain users"** — the UI shows `₹249` with a strike-through, then **Free / ₹0**.
4. Candidate profile-highlight durations are fixed by tier: **₹99 → 15 days, ₹249 → 30 days, ₹599 → 45 days**.
5. **Free vs ₹249 (Basic) are separate tiers.** "Free" = profile creation only (no job-post entitlement).
6. **Assisted Hiring is "Contact Us" only — no fixed price in the system right now** (the founder's `₹3900 / 5 posts` and `₹900 / candidate` notes are NOT in scope for v2).

---

## 2. Finalised plan catalogue

### 2.1 Candidate (Employee) plans

| Tier | Price | Highlight | Key entitlements |
|------|-------|-----------|------------------|
| **Free** | ₹0 | — | Unlimited job apply · Upload CV · Employer visibility · Job search |
| **Starter** | ₹99 | **15 days** profile highlight | Unlimited job apply · Active Profile tag · Profile Strength Score · Score improvement tips · Resume Maker (uses credits) · Job Alert ("Notify me") |
| **Pro** | ₹249 | **30 days** profile highlight | Everything in Starter + Profile Highlighted · Verified Job Search Filter · WhatsApp Job Alert · Verified Candidate Badge (Phone + Email) · HR-format CV |
| **Premium** | ₹599 *(or 125 credits)* | **45 days** profile highlight | Everything in Pro + Visibility Booster · Direct Shortlist Queue · HR-format **ATS-optimised** CV · Priority Interview Slot · Profile Booster |
| **Assisted** | ₹999 | — | Assisted support by our team · Fastest interview scheduling |

- **Referral reward (candidate): 1 referral = 5 credits.**
- Premium can be bought for ₹599 **or** redeemed with **125 candidate credits**.

### 2.2 Employer plans (NO validity on any tier)

| Tier | Price | Job posts | Applications | Number unlocks | CV download | Credits granted | Filters / extras |
|------|-------|-----------|--------------|----------------|-------------|-----------------|------------------|
| **Free** | ₹0 | — (profile creation only) | — | — | — | — | — |
| **Basic** | ~~₹249~~ **Free (limited time)** | 1 | 51 | 5 | — | — | — |
| **Standard** | ₹599 | 1 | 140 | 15 (+ CV) | included | — | Active Profile Filter |
| **Most Popular / Fast Hiring** | ₹1149 | 2 | 300 | 50 (+ CV) | included | — | Active + Verified Profile Filter · **PMSC** · use credits to unlock extra numbers/CVs |
| **Smart Choice** | ₹1749 | Multiple (1 job = 9 credits) | Unlimited | Multiple (credit-based) | credit-based | **129 credits** | Change job post anytime · **PMSC** |
| **Corporate Choice** | ₹2499 | Bulk / multiple | — | credit-based | credit-based | **199 credits** | **Direct Shortlist Queue** (Name + Profile match; Skill + Location + Experience match) · Bulk hiring · Top placement |
| **Assisted Hiring** | **Contact Us** (no fixed price) | — | — | — | — | — | Hustle-free hiring: we send **3–5 selected candidates per post** for final interview · Candidate calling · Interview scheduling · Blue-collar + White-collar + Office jobs |

- **Referral reward (employer): 1 referral = 9 credits.**
- **Employer credit cost table** (applies to credit-based tiers — Smart Choice, Corporate Choice, and "use credits to unlock" on Most Popular):
  - **1 Job Post = 9 credits**
  - **1 Number Unlock = 1 credit**
  - **1 CV Download = 2 credits**

> **Two billing models coexist on the employer side:**
> - **Quota plans** (Basic, Standard, Most Popular): the plan grants fixed counters (job posts / applications / unlocks). No credits, no expiry.
> - **Credit plans** (Smart Choice, Corporate Choice): the plan grants a credit balance; actions deduct per the cost table.
> Most Popular is a hybrid — fixed quotas **plus** the option to spend purchased credits for extra unlocks/CVs.

---

## 3. Data model changes (`packages/db`)

New migration: `0008_pricing_v2.sql`.

### 3.1 Extend `plans`
The current `plans` table (`0001_init.sql`) has `price, duration, credits, features[], plan_type, payment_type`. Add structured entitlement columns so gating is data-driven instead of string-parsed from `features[]`:

```sql
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS tier              VARCHAR(32),       -- 'free','basic','standard','most_popular','smart','corporate','assisted','starter','pro','premium'
  ADD COLUMN IF NOT EXISTS job_post_quota    INT,               -- NULL = unlimited / credit-based
  ADD COLUMN IF NOT EXISTS application_quota INT,               -- NULL = unlimited
  ADD COLUMN IF NOT EXISTS unlock_quota      INT,               -- NULL = credit-based
  ADD COLUMN IF NOT EXISTS cv_download_quota INT,               -- NULL = credit-based / none
  ADD COLUMN IF NOT EXISTS highlight_days    INT,               -- candidate highlight duration (15/30/45)
  ADD COLUMN IF NOT EXISTS is_credit_based   BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_contact_sales  BOOLEAN NOT NULL DEFAULT FALSE,  -- Assisted Hiring
  ADD COLUMN IF NOT EXISTS list_price        NUMERIC(10,2),     -- strike-through MRP (e.g. 249 shown crossed → free)
  ADD COLUMN IF NOT EXISTS feature_flags     JSONB NOT NULL DEFAULT '{}';     -- {active_filter,verified_filter,pmsc,direct_shortlist,priority_interview,verified_badge,ats_cv,resume_maker,whatsapp_alert,...}
```

`duration` stays in the column for candidate highlight back-compat, but **employer plans set `duration = NULL`** (requirement #2).

### 3.2 Employer entitlement counters
Quota plans need per-employer remaining counters that persist with no expiry. Add to `employers` (or a dedicated table — see decision in §8):

```sql
ALTER TABLE public.employers
  ADD COLUMN IF NOT EXISTS current_plan_id     BIGINT REFERENCES public.plans(id),
  ADD COLUMN IF NOT EXISTS job_posts_remaining INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS applications_cap    INT,            -- per-job application cap from plan (NULL = unlimited)
  ADD COLUMN IF NOT EXISTS unlocks_remaining   INT NOT NULL DEFAULT 0;
-- `credits` column already exists for credit-based plans.
```

### 3.3 Number-unlock + CV-download tracking
```sql
CREATE TABLE IF NOT EXISTS public.contact_unlocks (
  id           BIGSERIAL PRIMARY KEY,
  employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cost_credits INT NOT NULL DEFAULT 0,   -- 0 if covered by quota
  source       VARCHAR(16) NOT NULL,     -- 'quota' | 'credit'
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employer_id, candidate_id)      -- unlocking the same candidate twice is free
);

CREATE TABLE IF NOT EXISTS public.cv_downloads (
  id           BIGSERIAL PRIMARY KEY,
  employer_id  BIGINT NOT NULL REFERENCES public.employers(id) ON DELETE CASCADE,
  candidate_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cost_credits INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 3.4 Assisted Hiring leads (Contact Us)
```sql
CREATE TABLE IF NOT EXISTS public.assisted_hiring_leads (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  side         VARCHAR(16) NOT NULL,          -- 'employer' | 'candidate'  (₹999 assisted, etc.)
  name         VARCHAR(255) NOT NULL,
  company      VARCHAR(255),
  mobile       VARCHAR(15) NOT NULL,
  email        VARCHAR(255),
  message      TEXT,
  status       VARCHAR(20) NOT NULL DEFAULT 'new',  -- new | contacted | closed
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 3.5 Candidate highlight
Reuse existing `candidate_profiles.boost_status` / `boost_expiry` + `profile_boosts` for the **profile highlight** (15/30/45 days). The activation handler sets `boost_expiry = now + highlight_days`.

---

## 4. Seed data (`packages/db/seed.sql`)

Replace the current candidate + employer plan inserts. New `plan_key`s:

**Candidate:** `cand_free`, `cand_starter_99`, `cand_pro_249`, `cand_premium_599`, `cand_assisted_999`.
**Employer:** `emp_free`, `emp_basic_249`, `emp_standard_599`, `emp_popular_1149`, `emp_smart_1749`, `emp_corporate_2499`, `emp_assisted` (contact sales).

Each row sets `tier`, the quota columns, `highlight_days`, `is_credit_based`, `is_contact_sales`, `list_price` (e.g. Basic: `price = 0, list_price = 249`), `feature_flags`, and `features[]` (human-readable bullets for the PriceCard). `payment_type` reuse: candidate tiers → new `plan_subscription` type (see §5.1); employer credit packs keep `employer_credits`.

> The Basic "free for limited time" toggle is data-driven: set `price = 0, list_price = 249`. To end the promo later, set `price = 249, list_price = NULL` — no code change.

---

## 5. API changes (`apps/api`)

### 5.1 New `payment_type`s
Extend the `payment_type` enum + `PAYMENT_TYPES` in `packages/shared/src/enums.ts`:
add `'plan_subscription'` (candidate/employer tier purchase) and `'number_unlock'`, `'cv_download'` (if ever sold à la carte; otherwise these are credit deductions, not payments).

### 5.2 Plan activation (`services/paymentActivation.ts`)
Add a `plan_subscription` branch:
- **Candidate tier:** set highlight (`boost_expiry = now + plan.highlight_days`), persist active tier on the profile, unlock feature flags (verified filter, WhatsApp alert, ATS CV, etc.). ₹999 also creates an `assisted_hiring_leads` row (`side='candidate'`).
- **Employer quota tier:** set `current_plan_id`, **add** `job_posts_remaining += job_post_quota`, `unlocks_remaining += unlock_quota`, `applications_cap = application_quota`. No expiry written.
- **Employer credit tier (Smart/Corporate):** `credits += plan.credits` (reuse existing `employer_credits` ledger path), set `current_plan_id`.

### 5.3 Job posting (`routes/employer.ts` → `POST /post-job`)
Replace the flat `if (emp.credits < 1)` with plan-aware deduction:
- If on a **quota plan**: require `job_posts_remaining > 0`; decrement it.
- If on a **credit plan**: require `credits >= 9`; deduct 9, ledger `reason='job_post'`.
- Enforce `applications_cap` when accepting applications (see §5.5).

### 5.4 New endpoints
- `POST /api/employer/unlock-contact` — body `{ candidate_id }`. Idempotent via `contact_unlocks` unique key. Deduct from `unlocks_remaining` (quota) or 1 credit (credit plan). Returns candidate phone/email.
- `POST /api/employer/download-cv` — body `{ candidate_id }`. Deduct 2 credits (or quota). Returns CV URL. Records in `cv_downloads`.
- `GET /api/employer/entitlements` — returns `{ plan, job_posts_remaining, unlocks_remaining, applications_cap, credits }` for dashboard display.
- `POST /api/leads/assisted-hiring` — public/auth, creates `assisted_hiring_leads` row, notifies admin. Used by both the employer "Assisted Hiring → Contact Us" and candidate ₹999 flows.
- `GET /api/employer/shortlist-queue/:job_id` — Direct Shortlist Queue (Corporate/Premium): ranked candidates by Name + Profile/Skill/Location/Experience match (reuse `services/matching.ts`). Gated by `feature_flags.direct_shortlist`.

### 5.5 Application cap enforcement
When a candidate applies (`routes/candidate.ts` apply endpoint), and the job's employer is on a quota plan, count `applications` for that job; reject (or stop surfacing) once `applications_cap` is reached. **This logic lives entirely on the employer's entitlement — it does not read or write any candidate-plan state** (requirement #1).

### 5.6 Feature-flag gating helper
Add `services/entitlements.ts` with helpers: `employerHasFeature(employerId, flag)` and `candidateHasFeature(userId, flag)` reading `plans.feature_flags` of the user's active tier. Used to gate: PMSC, Active/Verified filters, Direct Shortlist Queue, Priority Interview, Verified Badge, ATS CV, WhatsApp alerts, Resume Maker.

---

## 6. Frontend changes (`apps/web`)

### 6.1 Separation (requirement #1)
- **Candidate pricing page:** new route `app/(public)/pricing/page.tsx` (or `app/(public)/candidate-plans/`) — fetches `GET /api/plans?plan_type=candidate` only.
- **Employer pricing page:** the existing `app/(public)/employers/page.tsx` pricing section + a dedicated `app/(public)/employer-plans/` — fetches `plan_type=employer` only.
- No component reads both families. No cross-links that imply shared credits.

### 6.2 `PriceCard` enhancements
Extend `components/ui/PriceCard.tsx` to support:
- **Strike-through list price** (`listPrice` prop) → renders `~~₹249~~ Free` for the Basic promo.
- **"Contact Us" CTA** (no price) for Assisted Hiring — hides the `₹` block, swaps CTA to open the lead form.
- Optional **credits line** ("129 credits included") and a small **credit-cost footnote** ("1 job = 9 credits · 1 unlock = 1 credit · 1 CV = 2 credits") on credit-based cards.
- Remove the `/ duration` suffix for employer cards (no validity).

### 6.3 Pages to update / add
| Page | Change |
|------|--------|
| `app/(public)/employers/page.tsx` | Render the 6 employer tiers + Assisted Hiring card from API; no "duration"; Basic shows strike-through Free. |
| `app/(public)/pricing` *(new)* | Candidate 5-tier grid with 15/30/45-day highlight badges. |
| `app/employer/credits/page.tsx` | Reframe as **"Plans & Credits"**: show current plan + entitlement counters (`job_posts_remaining`, `unlocks_remaining`), buy credit tiers (Smart/Corporate). |
| `app/employer/post-job/page.tsx` | Show remaining job-post quota or credit cost (9 credits); block when exhausted with upsell. |
| `app/employer/applications/*` | Add **Unlock number** + **Download CV** buttons with credit/quota cost confirmation; show Direct Shortlist Queue for entitled plans. |
| `app/candidate/booster/page.tsx` | Reframe to the new candidate tiers (highlight durations) instead of 3/7/30-day boosts. |
| `app/(public)/page.tsx` | Update any homepage pricing snippets to match. |
| Assisted Hiring lead form *(new)* | Modal/page posting to `/api/leads/assisted-hiring`. |
| Admin (`app/admin/...`) | View/manage `assisted_hiring_leads`; the plan catalogue is already editable via the `plans` table. |

### 6.4 i18n
Add EN/HI strings for new tier names, feature bullets, credit-cost footnotes, and the Contact-Us form (the app already uses `next-intl`).

---

## 7. Out of scope (v2)
- Fixed pricing for Assisted Hiring (`₹3900 / 5 posts`, `₹900 / candidate`) — **not in the system per founder** (Contact Us only).
- Any data sharing, cross-sell, or unified wallet between candidate and employer sides.
- GST invoicing changes beyond what already exists.
- Partner (registration_partner / bd_partner) plan changes — separate UI, out of this PRD.

---

## 8. Decisions (confirmed by founder 2026-06-04)

1. **Application quota = PER job post.** Each job gets its own cap (Basic 51, Standard 140, Most Popular 300). Enforced on the employer's job, never on candidate state.
2. **Most Popular extra unlocks → buy credits to continue.** After the 50 included unlocks, the employer can purchase credits and keep unlocking at 1 credit each (hybrid quota+credit plan).
3. **Candidate Premium "125 credits" → unlocks the tier.** Spending 125 candidate credits activates the full ₹599 Premium plan (45-day highlight + all features).
4. **Free vs Basic-promo → show both cards.** Free = profile creation only; Basic = free-during-promo with 1 post / 51 apps / 5 unlocks.
5. **Employer entitlement storage (eng decision):** counters on `employers` (§3.2), one active plan at a time, quotas additive on purchase.

---

## 9. Phased rollout

- **Phase 1 — Data & catalogue:** migration `0008_pricing_v2.sql`, seed rewrite, shared enum/type updates, `GET /api/plans` returns new fields. *(No behaviour change yet; lowest risk.)*
- **Phase 2 — Pricing UI:** new `PriceCard` (strike-through, contact-us, credits), employer + candidate pricing pages, homepage. *(Display only.)*
- **Phase 3 — Employer entitlements engine:** quota/credit deduction on post-job, unlock-contact, download-cv endpoints; entitlements dashboard; application-cap enforcement.
- **Phase 4 — Feature gating:** PMSC, Active/Verified filters, Direct Shortlist Queue, Priority Interview, Verified Badge, ATS CV, WhatsApp alerts, Resume Maker, candidate highlight durations.
- **Phase 5 — Assisted Hiring leads:** Contact-Us form + admin lead management + ₹999 candidate assisted flow.
- **Phase 6 — QA & migration:** verify no candidate↔employer state crossover; migrate existing employers/credits onto the new model; regression-test payment activation idempotency.

---

## 10. Acceptance criteria
- [ ] Candidate and employer plans are fetched, rendered, and billed through **separate** code paths with **no shared state**.
- [ ] No employer plan exposes or enforces any validity/expiry.
- [ ] Basic ₹249 renders as struck-through `₹249` → **Free**, toggleable purely via `plans` data.
- [ ] Candidate ₹99 / ₹249 / ₹599 set 15 / 30 / 45-day highlight respectively on activation.
- [ ] Employer job-post / number-unlock / CV-download correctly deduct from quota or credits (9 / 1 / 2) and are idempotent.
- [ ] Assisted Hiring shows **Contact Us** (no price) and creates a lead.
- [ ] Existing Razorpay → activation flow still works (idempotent) for the new `plan_subscription` type.
</content>
</invoke>
