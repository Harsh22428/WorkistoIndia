# Manual QA — Candidate Plans v3 (feature gating)

Run this after deploy. **Prerequisite:** migration `0018_candidate_plans_v3.sql` must be
applied (PRE_DEPLOY `db-migrate` runs it). Verify first:

```sql
-- expect a row for 0018 (and 0017)
select * from public._migrations order by name desc limit 3;
-- expect the new columns/table to exist
select column_name from information_schema.columns
  where table_name='candidate_profiles' and column_name='current_plan_expiry';
select column_name from information_schema.columns
  where table_name='applications' and column_name='priority';
select to_regclass('public.candidate_assisted_requests');
```

If any are missing, STOP — the app will 500 on apply-job and gated routes until migrated.

## Test accounts
Use OTP dev bypass `123456` (see project notes). You need:
- **C-Free** — candidate on Free plan (no purchase)
- **C-Basic** — candidate granted `cand_starter_99` (₹59)
- **C-Premium** — candidate granted `cand_premium_599`
- **E1** — employer with at least one active job

To grant a plan without cash in QA: admin/SQL set `candidate_profiles.current_plan_id`
+ `current_plan_expiry` (future), or run the redeem/payment flow.

## Checklist

| # | Feature | Steps | Expected |
|---|---------|-------|----------|
| 1 | **Resume Maker gate** | C-Free → /candidate/resume → Generate tab | All templates show 🔒; button reads "Unlock Resume Maker — upgrade" → /candidate/booster. API `POST /candidate/generate-resume` → `402 feature_locked:resume_maker` |
| 2 | **Resume Maker unlocked** | C-Basic → same | `simple`/`modern` unlocked, generate produces PDF. `corporate`(HR)/`ats` still 🔒 |
| 3 | **HR / ATS templates** | C-Premium → same | `corporate` and `ats` unlocked; both generate. ATS PDF is single-column, no color |
| 4 | **Score tips gate** | C-Free → /candidate/analyzer (after uploading a resume) | Score shows; "🔒 Score improvement tips" card with Unlock button. No suggestions/missing-keywords. API returns `tips_locked:true` |
| 5 | **Score tips unlocked** | C-Basic → same | Suggestions + missing keywords render; no lock card |
| 6 | **Verified job filter** | C-Free → /candidate/recommended | Shows "🔒 Verified-only filter" link (no toggle). Hitting `?verified_only=true` → 402 |
| 7 | **Verified filter unlocked** | C-Basic (has verified_filter? no — needs Recommended+) → use a Recommended/Premium candidate | Checkbox "Verified employers only"; toggling filters list to verified employers |
| 8 | **Verified badge** | Grant C-Premium a plan (verified_badge flag) | `candidate_profiles.verified` becomes true; E1 search shows green "Verified" badge on that candidate |
| 9 | **Throttled visibility** | Seed several free + a couple boosted candidates → E1 → /employer/search | Boosted shown first with "Boosted" badge; free still appear but after, capped at 10 |
| 10 | **Direct shortlist** | C-Premium applies to E1's job | `applications.priority=true`; E1 → /employer/applications shows that applicant FIRST with "Priority" badge |
| 11 | **Free apply still works** | C-Free applies to a job | Succeeds, `priority=false`. (Regression check: apply-job didn't break) |
| 12 | **Job alert cron gate** | Trigger `runCronByKey("job_alert")` with a new matching job | Only candidates whose active plan has `job_alert` get notified; Free candidates do not |
| 13 | **WhatsApp alert gate** | `runCronByKey("whatsapp_daily_alert")` | Registered candidates need `whatsapp_alert` flag; anonymous bot subscribers still receive |
| 14 | **Ops perks stub** | Grant C-Premium / Assisted | Rows appear in `candidate_assisted_requests` (priority_interview / assisted_support / fast_interview); admins get a "Action needed" notification |
| 15 | **Plan expiry** | Set a candidate's `current_plan_expiry` to the past | Gated routes return `402 plan_expired`; features lock again |

## Automated coverage already in place
`apps/api/src/services/__tests__/candidateEntitlements.test.ts` — 16 tests proving the
gating decision logic (free/paid/expired/missing-flag/stale-plan/empty-cron-set) without
a DB. Run: `npm --workspace apps/api run test`.
