# Final Task List — WorkistoIndia

> Step-by-step actions to finish the work. Do **Section 1 (Blocking)** first, in order.
> Most of Section 1 needs a dashboard login or a values decision — things only you can do.
> Last updated: 2026-05-31.

---

## Section 1 — Blocking before go-live (do first)

### 1.1 Make the resumes bucket PRIVATE  🔴 security
The code now stores a storage **path** and serves short-lived **signed URLs** for resumes
(resumes contain phone/email/address — PII). For this to actually protect them, the bucket
must be private.

- [ ] Open Supabase Dashboard → **Storage** → bucket `resumes` (or the name in
      `SUPABASE_STORAGE_BUCKET_RESUMES`).
- [ ] Set the bucket to **Private** (turn OFF "Public bucket").
- [ ] Upload a resume as a candidate, then open it from the candidate Resume page —
      confirm the link works (it should be a `…/sign/…` URL that expires).

### 1.2 Rotate or delete the demo super-admin  🔴 security
During verification I seeded a demo account on your **live** Supabase.

- [ ] Decide: rotate the password OR delete the account.
  - Rotate: Supabase Dashboard → **Authentication → Users** → `superadmin@workistoindia.com` → reset password.
  - Delete: remove that auth user + its `public.users` row.
- [ ] Ensure `SEED_DEMO_SUPERADMIN` is **unset** in `.env.local` and production.
- [ ] Create your own real super-admin (your email) before relying on the console.

### 1.3 Add the Razorpay webhook secret  🟠 payments
The webhook route validates Razorpay's signature against this.

- [ ] Razorpay Dashboard → **Settings → Webhooks → Add** → URL `https://<api-host>/api/payment/webhook`.
- [ ] Enable events: `payment.captured`, `payment.failed`.
- [ ] Copy the secret → add to `.env.local`: `RAZORPAY_WEBHOOK_SECRET=<secret>`.
- [ ] Restart the API.

### 1.4 Confirm the DB connection string is the IPv4 pooler  🟠 infra
Free-tier `db.<project>.supabase.co` is IPv6-only and breaks migrations/seed from IPv4 machines.

- [ ] Supabase → **Project Settings → Database → Connection Pooling** → copy the
      **Transaction pooler** URL (`...pooler.supabase.com:6543...`).
- [ ] Set `SUPABASE_DB_URL` in `.env.local` to that value.

### 1.5 Set production environment variables
- [ ] `CORS_ALLOWED_ORIGINS` = your real web origin(s), comma-separated.
- [ ] `TRUST_PROXY` = number of proxy hops in front of the API (e.g. `1`).
- [ ] `RUN_CRON=1` on **exactly one** API worker (not all replicas).
- [ ] Notification channels you intend to use: SMTP, `WHATSAPP_PROVIDER` + Twilio/WATI keys,
      Firebase Admin keys. (App already has the code; empty keys = that channel no-ops.)

---

## Section 2 — Verify everything works (smoke test)

Run after Section 1. Each step should pass before the next.

- [ ] `npm run dev` → API logs `API listening on :4000`, web on `:3000`.
- [ ] `curl http://localhost:4000/health` → `{"ok":true,...}`.
- [ ] Register a **candidate** → complete profile → upload a PDF resume → analyzer shows a score.
      (Non-PDF upload should be rejected — PDF-only filter.)
- [ ] Register an **employer** → buy credits (Razorpay test card) → post a job → as admin approve it.
- [ ] Candidate applies → employer sees applicant → shortlist → schedule interview (dropdowns, no IDs).
- [ ] Buy a **profile boost** (test card) → confirm boost banner appears.
- [ ] As a **partner**, register a candidate → commission row appears → try Withdraw:
      a request **above** your balance must be rejected (`insufficient_balance`).
- [ ] Admin tables: search/sort/paginate; export CSV; Settings → run a cron (e.g. `boost_expiry`).
- [ ] Switch language to **हि** in any dashboard → nav + chrome flip to Hindi.

Razorpay test cards (test mode only): `4111 1111 1111 1111`, any future expiry, CVV `123`, OTP `1234`.

---

## Section 3 — Remaining engineering work (not yet built)

### 3.1 Automated tests (Phase 12 — partial)
- [ ] E2E: employer flow (post-job → approve → hire)
- [ ] E2E: partner flow (register → commission → withdraw)
- [ ] E2E: admin flow (verify employer, approve/feature job, CSV export)
- [ ] RLS-bypass test against Supabase
- [ ] Razorpay test-mode payment E2E

### 3.2 Deferred backend items (from TODOS.md / SUPERADMIN_PLAN.md)
- [ ] E4: wire anomaly alert dispatch into the notification service
- [ ] T10: 180-day `activity_log` retention export → cold storage cron
- [ ] Drop the legacy `admin_activity_log` table once the console is verified
- [ ] Cache the JWT→user lookup in `authJwt` (avoid a remote round-trip per request)
- [ ] (Optional) read-only "view as user" impersonation for support

### 3.3 Lock down `payment/create-order` `meta.amount`  🟠 security (latent)
- [ ] `create-order` still lets the client pass `meta.amount` when no `plan_id`. All real flows
      now pass `plan_id`, so it's low-severity — but require `plan_id` (or validate `meta.amount`
      against a plan) so a client can never set an arbitrary price.
      File: `apps/api/src/routes/payment.ts` (`create-order` handler).

### 3.4 Nice-to-haves surfaced during the work
- [ ] Exempt admin roles from the `/verify-phone` redirect on login.
- [ ] i18n: extend beyond nav/chrome to deep form screens (use a native Hindi reviewer).
- [ ] Add magic-link email login (optional third login tab).

---

## Section 4 — Reference: what changed this session

**Frontend (all 23 stub screens polished + verified):** admin tables (reusable `DataTable`),
admin settings cron triggers, candidate (analyzer/recommended/saved/booster/notifications),
employer (profile/jobs/recommended/search/interviews/credits), partner (register/withdraw),
bilingual dashboard nav+chrome.

**Security fixed:** partner withdraw balance guard; rate limiting on `/auth` + `/payment`;
private-bucket signed URLs for resumes; candidate email stripped from employer-facing responses;
CSV formula-injection guard (`apps/web/lib/csv.ts`); resume upload PDF-only filter.
Mass-assignment confirmed safe (zod strips unknown keys).

**Bug fixed:** `packages/db/seed.sql` lines 31 & 33 used double quotes for string values,
aborting the entire seed (plans/templates/commission_rules were empty). Fixed + re-seeded.

**New/changed files:**
`apps/web/components/ui/DataTable.tsx`, `apps/web/lib/csv.ts`, `apps/api/src/lib/storage.ts`,
the 23 screen `page.tsx` files, 4 dashboard `layout.tsx`, `apps/web/components/DashShell.tsx`,
`apps/web/messages/{en,hi}.json`, `apps/api/src/index.ts`, `apps/api/src/routes/{partner,candidate,employer}.ts`,
`apps/api/src/services/{matching,resumeGenerator}.ts`, `packages/db/seed.sql`.
