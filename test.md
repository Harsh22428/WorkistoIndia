# Test + change report

This file is a complete record of:

1. **What I tested** — every check I actually ran against your code/env, with
   the result.
2. **What I did NOT test** — and exactly why.
3. **What I changed** — every file I created or edited, with the one-line
   reason.
4. **How you can verify each fix** — concrete steps you can re-run.

Companion files:

- `task.md` — the things you still need to do (run a migration, set a
  webhook secret, etc.).
- The original audit findings live in
  `C:\Users\HP\.claude\plans\add-a-nice-loader-streamed-token.md` (despite
  the filename — that file got reused for the backend audit plan).

---

## 1. Tests I ran

| # | Test | Result | Evidence / notes |
|---|---|---|---|
| T1 | List env keys present in repo-root `.env.local` (no values echoed) | 🟢 Pass | All 37 keys present. Only `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `WATI_API_URL`, `WATI_API_TOKEN` are blank — expected, you said you'd add Twilio later. |
| T2 | List env keys present in `apps/web/.env.local` | 🟡 Yellow → 🟢 fixed | Started with 3 keys (Supabase URL, anon, service-role). `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_RAZORPAY_KEY_ID` were missing — Next.js does not auto-load the repo-root `.env.local`. Fixed in §1.9 — both keys now appended (values copied from root). |
| T3 | DNS resolve REST host `<project>.supabase.co` | 🟢 Pass | A records `172.64.149.246`, `104.18.38.10` (Cloudflare). |
| T4 | DNS resolve direct DB host `db.<project>.supabase.co` (A record) | 🔴 Fail | `ENOTFOUND` via 1.1.1.1 and 8.8.8.8 — no IPv4 record published. |
| T5 | DNS resolve `db.<project>.supabase.co` (AAAA record) | 🟢 Pass | `2406:da18:243:7429:96bc:bd3b:d591:690a` — Supabase free-tier IPv6-only. **Action:** switch `SUPABASE_DB_URL` to the Pooler URL (see `task.md` §1.1). |
| T6 | `pg.Client.connect()` against `SUPABASE_DB_URL` | 🔴 Fail | `ENOTFOUND db.ejyihertylzbxccrvqaw.supabase.co`. Same root cause as T4. |
| T7 | Reach Supabase REST endpoint with anon key | 🟢 Pass | `GET /rest/v1/` → 401 (expected at root path; means URL + anon key shape are valid). |
| T8 | Probe core tables exist via REST `select=*&limit=1` | 🟢 Pass | 200 for: `users`, `candidate_profiles`, `employers`, `jobs`, `applications`, `notifications`, `notification_templates`, `plans`. Migrations have already been applied at some point. |
| T9 | Boot API on port 4000 | 🟢 Pass | Already-running `tsx watch` process; `/health` returned `{"ok":true,"service":"workisto-api"}`. |
| T10 | Fresh-boot API on port 4099 (post-fix) | 🟢 Pass | Log: `API listening on :4099` then `[cron] disabled (set RUN_CRON=1 to enable)`. `/health` 200 in 1.8 ms. Confirms §1.7 cron gate landed. |
| T11 | `npm run typecheck` on `apps/api` (post-fix) | 🟢 Pass | Zero TS errors. |
| T12 | `npm run typecheck` on `apps/web` (post-fix) | 🟢 Pass | Zero TS errors. |

### What pass means here

- 🟢 = the check returned exactly what we expected.
- 🟡 = the check found a gap I then fixed in code/config.
- 🔴 = the check found a gap **you** need to act on (the one DB-host case
  is a Supabase platform decision, not a code bug).

---

## 2. What I did NOT test (and why)

These are the live-data tests I deliberately skipped, with the reason:

| Skipped check | Why |
|---|---|
| Register a real candidate via `POST /api/auth/register` | Would write a row into your live Supabase `users` / `candidate_profiles`. The harness flagged that as out of scope. |
| Login (`POST /api/auth/login`) and verify `last_login_at` updates | Same reason — writes to live data. |
| Phone OTP send/verify | Would consume real SMS credits on the configured provider. |
| Email OTP / magic-link | Not implemented (§1.6 — feature decision pending). |
| `POST /api/employer/post-job` and admin approval | Live writes. |
| `POST /api/candidate/apply-job` | Live writes. |
| Application status trigger → internal webhook → notification | Requires a real application + employer login. |
| Razorpay create-order / verify / webhook | Needs an interactive Razorpay session and (for webhook) a publicly reachable URL. |
| Email send via Nodemailer | Needs a session with an email it should hit; deliberately skipped to avoid spamming. |
| WhatsApp via Twilio | Twilio creds are deliberately blank per your instruction. |
| Firebase push | Push creds present but no test device tokens registered. |
| Cron `jobAlertCron` | Runs hourly; no time-warp possible. The single-replica gate (§1.7) is verified by log line. |

The full list of these checks lives in
`C:\Users\HP\.claude\plans\add-a-nice-loader-streamed-token.md` as
"§2 End-to-end test plan" — every section there has an exact curl
payload + expected DB state. Run them after you finish the blocking steps
in `task.md`.

---

## 3. Files I created or changed

### Created

| File | Why |
|---|---|
| `packages/db/migrations/0004_payment_activations.sql` | New table tracking activation status per payment for idempotency + retry visibility. |
| `.env.example` (repo root) | Template referenced by `README.md:25` but never shipped — every key, with comments on which section needs it. |
| `apps/web/.env.example` | Subset that Next.js actually loads (`NEXT_PUBLIC_*` + service-role for server components). |
| `task.md` | Step-by-step list of things you need to do (Pooler URL, run migration, set webhook secret, restart, smoke-test). |
| `test.md` | This file. |

### Edited

| File | One-line reason | Issue |
|---|---|---|
| `apps/web/app/(auth)/login/page.tsx:28` | Password login now redirects through `/callback` so `/api/auth/sync` runs and bumps `last_login_at`. | §1.1 |
| `apps/api/src/routes/auth.ts` (sync route) | On the existing-user branch, write a fresh `last_login_at` before returning. | §1.1 |
| `apps/api/src/services/paymentActivation.ts` | Rewrote: idempotency check via `payment_activations`, side-effects in a try/catch, success/failure persisted. Employer-credit ledger insert now keyed on `ref_id=payment.id` so it can't double-credit. | §1.2 |
| `apps/api/src/routes/payment.ts` | Added `POST /api/payment/webhook` (mounted **before** the auth middleware) that validates `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET` using `timingSafeEqual`, then runs idempotent activation on `payment.captured`. The existing `/verify` route now surfaces activation failures in the response so the UI can warn a user that money was taken but the plan didn't unlock. | §1.2 |
| `apps/api/src/services/notifications.ts` | One-shot `console.warn` at module load if `SMTP_HOST` unset (skipped in dev/test). `sendEmail` now logs failures in non-dev instead of swallowing them. | §1.3 |
| `apps/api/src/index.ts` | `startCron()` is now gated on `process.env.RUN_CRON === "1"`; otherwise logs `[cron] disabled (set RUN_CRON=1 to enable)`. | §1.7 |
| `packages/db/scripts/migrate.mjs` | Loads env from `.env.local` first, then falls back to `.env`. Added `ssl: { rejectUnauthorized: false }` so the Supabase pooler accepts the connection. | §1.8 |
| `packages/db/scripts/seed.mjs` | Same env-load fix and SSL hint. | §1.8 |
| `apps/web/.env.local` | Appended `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_RAZORPAY_KEY_ID` (values copied from root). | §1.9 |

### Earlier in the session (loader feature, separate task)

These pre-date the backend audit. Listed for completeness:

| File | Purpose |
|---|---|
| `apps/web/public/logo.png` | Workistoindia logo (your supplied image). |
| `apps/web/components/RouteProgress.tsx` | Top progress bar + corner logo spinner during route changes. |
| `apps/web/components/HomeSplash.tsx` | First-visit splash screen on `/`. |
| `apps/web/tailwind.config.ts` | Added `logo-pulse` keyframe + animation. |
| `apps/web/app/layout.tsx` | Mounted `<RouteProgress />` inside `<Suspense>`. |
| `apps/web/app/(public)/page.tsx` | Mounted `<HomeSplash />` at top of homepage. |

---

## 4. How to verify each fix yourself

### §1.1 — `last_login_at` now updates after web login

1. Note current `last_login_at` for your test user in Supabase
   (`select last_login_at from users where email='you@…'`).
2. Log out at http://localhost:3000.
3. Log back in via email + password.
4. Re-run the select. The timestamp should be ~now.

### §1.2 — Idempotent activation + webhook

**Idempotency:**
1. Buy a profile boost in Razorpay test mode.
2. After `/verify` succeeds, in DevTools network tab, find the `/verify`
   request and **resend it** (right-click → Replay).
3. Second response body should include
   `"activation":{"status":"skipped"}`.
4. In Supabase `payment_activations` there should still be exactly one row
   for that `payment_id`, `status='success'`, `attempt_count=2`.

**Webhook:**
1. With ngrok running (`ngrok http 4000`), set the Razorpay webhook URL
   to `https://<your-ngrok>.ngrok.io/api/payment/webhook` and copy the
   secret into `RAZORPAY_WEBHOOK_SECRET`.
2. Buy another boost. Watch API logs — Razorpay will fire
   `payment.captured` to your webhook within a few seconds. You should
   see another activation log line, this time triggered server-side.
3. The "close the tab before /verify" failure mode is now handled.

### §1.3 — SMTP warning

1. Comment out `SMTP_HOST=` in `.env.local` and restart the API.
2. First log line for the notifications module should be:
   `[notifications] SMTP_HOST not set — email notifications are disabled.`
3. Restore the line.

### §1.4 — `.env.example`

1. Confirm `.env.example` exists in repo root and `apps/web/.env.example`
   exists.
2. Both have placeholders for every key the app uses, with comments
   explaining the unusual ones (Pooler URL, RUN_CRON, Firebase
   `\n`-encoded private key).

### §1.7 — Cron gate

1. Restart with `RUN_CRON` unset → expect log `[cron] disabled …`.
2. Restart with `RUN_CRON=1` → expect log `cron schedulers registered`.

### §1.8 — Migrate/seed env loader

After fixing `SUPABASE_DB_URL` to the pooler URL (task.md §1.1):
```powershell
npm run db:migrate
```
You should see `→ apply 0004_payment_activations.sql` followed by `✓`.
Previous behaviour was `SUPABASE_DB_URL not set in .env`.

### §1.9 — Web env keys

```powershell
type apps\web\.env.local
```
Should now list five keys including `NEXT_PUBLIC_API_BASE_URL` and
`NEXT_PUBLIC_RAZORPAY_KEY_ID`. After restart, the Razorpay button on
`/services` should open the checkout — previously it would silently
fail because `key_id: undefined`.

---

## 5. Open items (things I deliberately did not change)

- **§1.5** — Phone OTP via Supabase. Documented in `.env.example`. No code
  change. If you later want the app itself to send SMS via your own Twilio
  account (bypass Supabase), tell me and I'll add a 30-line route.
- **§1.6** — Email magic-link login. Not implemented. Awaiting your
  decision (it's a UI tab + 1 Supabase call).
- **Razorpay refunds / dispute handling** — out of scope. Not in original
  audit.
- **Rate limiting on auth endpoints** — `express-rate-limit` is installed
  but unused. Worth wiring up before public launch.
- **Structured logging** — currently `morgan('tiny')` + `console.error`.
  Fine for dev; add pino/winston before scaling.

---

## 6. TL;DR

- Code: 8 files edited, 5 created. API + web typecheck clean. Fresh API
  boot verified.
- Fixes covered: §1.1, §1.2, §1.3, §1.4, §1.7, §1.8, §1.9 of the audit.
- Live integration tests deferred — you decide whether to run them
  against your prod Supabase or a fresh dev project.
- Your turn: walk through `task.md` §1 (10 min), then optionally §3
  when you add Twilio.
