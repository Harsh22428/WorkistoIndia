# WorkistoIndia — Full-Stack Security Audit

**Date:** 2026-07-29
**Branch audited:** `qa/smoke-test-fixes` @ `41f13af`
**Scope:** `apps/web` (Next.js 14 App Router), `apps/api` (Express + Supabase service role), `packages/shared` (Zod schemas), `packages/db` (33 SQL migrations), Docker/DigitalOcean deploy specs, GitHub Actions, dependency tree.
**Method:** manual source review of all 224 first-party source files, RLS/migration review, `npm audit`, secret-scan of git history and tracked files.
**Changes made:** none. Nothing was committed or pushed. This report is the only new file.

---

## 1. Executive summary

The platform is in materially better shape than a typical pre-launch codebase. The architecture is sound: the browser never talks to Postgres directly, every table has RLS with deny-all, all money/quota logic is server-side, PII is masked by default, and there is a real append-only audit trail. The critical issues from the June 2026 audit (role escalation, payment replay, unprotected Aadhaar table) are all confirmed fixed in current code.

What remains is a second tier of issues — mostly authorization gaps within a role, concurrency bugs in the paid-quota accounting, and infrastructure hardening.

| Severity | Count | Headline |
|---|---|---|
| **High** | 3 | Contact-unlock IDOR reveals any user's phone/email incl. admins; quota TOCTOU races defeat paid limits; WhatsApp bot applies to jobs as any registered user |
| **Medium** | 7 | No admin-tier separation; full Aadhaar/PAN card images returned unmasked & unaudited; 500s leak internal errors; missing web security headers; PostgREST filter injection; Next image proxy open to any host; dependency CVEs |
| **Low** | 8 | CSV formula injection, notification spam to arbitrary user ids, non-atomic payout balance check, root containers, `--no-sandbox` Chromium, replayable signup tokens, partner-set passwords, reset does not revoke sessions |

**Nothing found is remotely exploitable without an account**, with one exception (§2.3, the WhatsApp bot). The unauthenticated attack surface — `/api/jobs`, `/api/plans`, `/api/leads`, `/api/auth/*` — is rate-limited, Zod-validated, and did not yield a finding.

---

## 2. High severity

### 2.1 Contact-unlock IDOR — an employer can unlock *any* user's phone and email

**File:** [apps/api/src/routes/employer.ts:186-213](apps/api/src/routes/employer.ts#L186-L213)
**Schema:** `UnlockContactSchema = z.object({ candidate_id: z.number().int() })` — [packages/shared/src/schemas.ts:445](packages/shared/src/schemas.ts#L445)

`candidate_id` is used verbatim as a `users.id`. Nothing verifies the target is actually a candidate:

```ts
const { data: u } = await admin.from("users")
  .select("name, email, mobile").eq("id", candidate_id).single();
res.json({ contact: { name: u?.name, email: u?.email, mobile: u?.mobile } });
```

**Failure scenario.** A newly registered employer gets 3 free unlocks at signup ([routes/auth.ts:19](apps/api/src/routes/auth.ts#L19)). They enumerate `candidate_id: 1..N` and receive the name, email, and mobile of super-admins, other employers, BD partners, and ARC partners — bypassing the entire masking layer that `maskContact()` exists to enforce. Free to run, three targets per account, unlimited accounts.

The same missing check exists on `/download-cv` (gated only by a prior unlock row, which the above creates).

**Fix.** Join to the role before charging and before returning:

```ts
const { data: u } = await admin.from("users")
  .select("name, email, mobile, role").eq("id", candidate_id).eq("role", "candidate").single();
if (!u) throw new HttpError(404, "candidate_not_found");
```

---

### 2.2 Quota accounting is a read-modify-write race — paid limits can be bypassed at will

**File:** [apps/api/src/services/entitlements.ts:137-192](apps/api/src/services/entitlements.ts#L137-L192)

Every metered action reads the counter, then writes `counter - 1` in a separate statement:

```ts
const remaining = Number(emp.unlocks_remaining ?? 0);
if (remaining <= 0) throw new HttpError(402, "no_downloads_left");
await admin.from("employers").update({ unlocks_remaining: remaining - 1 }).eq("id", employerId);
```

**Failure scenario.** An employer with `unlocks_remaining = 1` fires 100 concurrent `POST /api/employer/unlock-contact` requests for 100 different candidates. All 100 read `remaining = 1`, all pass the check, all write `0`. The employer gets 100 candidate phone numbers and CVs for one unlock. The `contact_unlocks` unique index only prevents double-charging the *same* candidate — it does not serialize different ones.

Identical pattern, identical exposure:
- `job_post` quota and the `active_job_limit` concurrency cap — same function.
- Referral credits: [routes/employer.ts:159-182](apps/api/src/routes/employer.ts#L159-L182) reads `referral_credits`, then writes `balance - cost` → redeem N plans for one block of credits.
- Credit top-up: [services/paymentActivation.ts:93](apps/api/src/services/paymentActivation.ts#L93) `credits: emp.credits + plan.credits`.
- Partner payouts: [routes/partner.ts:141-169](apps/api/src/routes/partner.ts#L141-L169) computes `available` then inserts — concurrent withdrawals each see the full balance.

**Fix.** Move the decrement into the database so it is atomic. Either a conditional update that returns the affected row:

```sql
UPDATE employers SET unlocks_remaining = unlocks_remaining - 1
WHERE id = $1 AND unlocks_remaining > 0 RETURNING unlocks_remaining;
```

(zero rows returned = out of quota), or a `SECURITY DEFINER` RPC wrapping the check + decrement + ledger insert in one transaction. The same applies to the payout balance check, which should be a single `INSERT ... SELECT` guarded by the computed balance.

---

### 2.3 WhatsApp bot applies to jobs on behalf of any registered candidate

**File:** [apps/api/src/services/whatsappBot.ts:163-207](apps/api/src/services/whatsappBot.ts#L163-L207)

In the `await_apply_name` state the sender types `Name, Phone`. The bot looks that phone up and, if it maps to an account, files an application **as that user** — with no proof the sender owns the number:

```ts
const [name, candidatePhone] = parts;
const { data: existingUser } = await admin.from("users").select("id").eq("mobile", candidatePhone).maybeSingle();
if (existingUser) {
  await admin.from("applications").insert({ candidate_id: existingUser.id, job_id: selectedJobId, ... });
}
```

**Failure scenario.** Anyone who can message the business WhatsApp number (a public channel; the WATI webhook secret protects the transport, not the sender) types `JOB` → a city → `1` → `Victim, +91XXXXXXXXXX`. An application is created under the victim's account. Repeat to spam every open job with a competitor's candidates, or to pollute an employer's pipeline. The victim receives status notifications for jobs they never applied to.

**Fix.** Only ever act on the *sender's* number. Bind the application to `phone` (the `waId` the webhook delivered), not to a number typed into the message body; treat any typed phone as lead data only.

---

## 3. Medium severity

### 3.1 No separation between admin tiers — `support` can do everything `super_admin` can

**File:** [apps/api/src/routes/admin.ts:17](apps/api/src/routes/admin.ts#L17) — `r.use(authJwt, requireAdmin())`
**Middleware:** [apps/api/src/middleware/auth.ts:62-70](apps/api/src/middleware/auth.ts#L62-L70)

`requireAdmin()` with no arguments checks only `role === "admin"`; the `admin_role` enum (`super_admin | moderator | support`, [0001_init.sql:74](packages/db/migrations/0001_init.sql#L74)) is ignored. Only the four `/activity-logs*` routes pass a tier.

Consequently a **support**-tier admin can: delete any user (`/delete-user`), ban any user, verify or reject UPI payments and thereby activate plans (`/qr-payments/:id/verify`), rewrite plan prices (`PUT /services/:id`), trigger arbitrary cron jobs, and reveal full Aadhaar/PAN numbers.

**Fix.** Tier the destructive and financial routes: `requireAdmin("super_admin")` on `/delete-user`, `/ban-user`, `/services/:id`, `/qr-payments/:id/verify|reject`, `/jobs/run/:key`, and the `?reveal=1` paths; leave read/moderation routes at `requireAdmin("super_admin", "moderator")`.

### 3.2 Full Aadhaar, PAN and business-registration card images returned unmasked and unaudited

**File:** [apps/api/src/routes/admin.ts:453-471](apps/api/src/routes/admin.ts#L453-L471) and [:496-516](apps/api/src/routes/admin.ts#L496-L516)

The detail endpoints select `*` and mask only the *numbers*:

```ts
.from("arc_profiles").select("*, users!...(...)")   // includes aadhar_photo, pan_photo, business_reg_photo
res.json({ arc: { ...p, aadhar_number: reveal ? p.aadhar_number : maskAadhaar(...) } });
```

The base64 card **images** are returned on every request regardless of `?reveal=1`, so the audit row (`reveal_arc_aadhaar`) is never written for the most sensitive artefact. The photos are stored as base64 data-URLs directly in Postgres columns ([schemas.ts ArcKycSchema](packages/shared/src/schemas.ts)), unencrypted at rest.

**Fix.** Exclude `*_photo` from the default select; serve them only under the same `reveal` gate that writes the audit row, ideally as short-lived signed URLs from a private bucket rather than inline base64. Encrypting the Aadhaar/PAN columns at rest (pgcrypto or app-level envelope encryption) remains the outstanding item from the June audit.

### 3.3 Unhandled errors leak internal messages to clients

**File:** [apps/api/src/middleware/error.ts:17-18](apps/api/src/middleware/error.ts#L17-L18)

```ts
console.error(err);
res.status(500).json({ error: "internal_error", message: err?.message });
```

Any unexpected throw returns the raw message — Postgres errors (table/column names, constraint names), Supabase storage errors, `fetch` failures with internal hostnames. Several routes also deliberately attach driver detail to `HttpError.meta` (`payment_record_failed`, `qr_payments_query_failed`), which the handler echoes.

**Fix.** In production return `{ error: "internal_error" }` only; log the message and a correlation id server-side and return the id. Strip `meta` for 5xx.

### 3.4 No security headers on the web app

**File:** [apps/web/next.config.mjs](apps/web/next.config.mjs)

`helmet()` protects the Express API ([index.ts:18](apps/api/src/index.ts#L18)), but the Next.js app — which serves every page a user actually sees — sets no `Content-Security-Policy`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy`, or HSTS. The app holds Supabase session tokens client-side, so the absence of CSP and framing protection is the difference between "an XSS would be contained" and "an XSS is full account takeover", and leaves dashboards clickjackable.

The code itself is clean of XSS sinks — zero uses of `dangerouslySetInnerHTML`, `innerHTML`, or `eval` across the whole web app, which is genuinely good — but headers are the defence-in-depth layer.

**Fix.** Add a `headers()` block to `next.config.mjs` with a CSP allowing only `self`, the Supabase origin, and the API origin; `frame-ancestors 'none'`; `Strict-Transport-Security`; `nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`.

### 3.5 Next.js image optimizer is an open proxy to any HTTPS host

**File:** [apps/web/next.config.mjs](apps/web/next.config.mjs) — `images: { remotePatterns: [{ protocol: "https", hostname: "**" }] }`

`/_next/image?url=https://anything` will fetch and re-serve any HTTPS URL through your server. That is an SSRF/egress primitive (cloud metadata endpoints are HTTPS-reachable in some setups), a bandwidth-and-CPU amplification vector, and a way to launder abusive content through your domain.

**Fix.** Enumerate the hosts you actually load: the Supabase project host, your CDN, and any logo host.

### 3.6 PostgREST filter injection in job-role autocomplete

**File:** [apps/api/src/routes/jobs.ts:125-136](apps/api/src/routes/jobs.ts#L125-L136)

```ts
const like = `%${q}%`;
.or(`title_en.ilike.${like},title_hi.ilike.${like}`)
```

`q` is raw user input concatenated into PostgREST's filter grammar. A comma, `.`, or parenthesis lets the caller append or restructure filter clauses (e.g. `?q=x,id.gt.0`). This is a public, unauthenticated endpoint.

Impact is bounded — the query is pinned to `job_roles`, a public taxonomy table, so the worst outcome today is bypassing the search filter. But it is a live injection into a query language, and it will become dangerous the moment this pattern is copy-pasted onto a table with real data.

**Fix.** Escape or reject PostgREST metacharacters (`,`, `.`, `(`, `)`, `"`, `:`) in `q`, or run two separate `.ilike()` queries and merge in JS.

### 3.7 Dependency vulnerabilities — 32 advisories, 2 critical, 14 high

`npm audit --omit=dev` on the production tree:

| Package | Severity | Note |
|---|---|---|
| `websocket-driver` | **critical** | resource-limit bypass, message corruption |
| `axios` <=1.17.0 | high (28 advisories) | prototype-pollution → credential injection, SSRF via NO_PROXY bypass, CRLF injection |
| `ws` 8.0.0–8.20.1 | high | uninitialized memory disclosure, DoS |
| `@grpc/grpc-js`, `firebase-admin` ≤12.7.0, `@google-cloud/firestore` | high | incl. *"Logging of the firestore key"* |
| `qs` / `express` 4.21.0–4.22.1 | moderate | remotely triggerable DoS |
| `uuid`, `protobufjs`, `basic-ftp`, `body-parser` | moderate | — |

Most are transitive through `firebase-admin` (push notifications) and `puppeteer`. `axios` and `express`/`qs` are on the request path.

**Fix.** `npm audit fix` clears `axios`, `qs`/`express`, `ws`, `websocket-driver`, `body-parser`, `protobufjs` without breaking changes. `firebase-admin` → 13.x is a major bump; schedule it, or drop the dependency if FCM push is not live (it is currently disabled when `FIREBASE_*` env vars are blank, which they are in the deploy spec).

---

## 4. Low severity / hardening

1. **CSV formula injection** — [admin.ts:688-720](apps/api/src/routes/admin.ts#L688-L720) and [superadmin.ts:232-239](apps/api/src/routes/superadmin.ts#L232-L239). `csvCell`/`esc` quote correctly but do not neutralise leading `=`, `+`, `-`, `@`. Exported `meta`, `route`, and `actor_name` contain attacker-influenced text; opening the export in Excel executes the formula. Prefix such cells with `'`.
2. **Notification injection to arbitrary user ids** — [employer.ts:475-517](apps/api/src/routes/employer.ts#L475-L517), `express-interest` accepts any `candidate_id` with no role or relationship check (unlike `/message`, which correctly requires an application). An employer can push attacker-worded notifications containing their own `company_name` to any user id, one per job they own. Add the same relationship guard, or at minimum `role = 'candidate'`.
3. **`featured_job` activation trusts client `meta.job_id`** — [payment.ts:99](apps/api/src/routes/payment.ts#L99) stores `input.meta` verbatim; [paymentActivation.ts:104-118](apps/api/src/services/paymentActivation.ts#L104-L118) features whatever `meta.job_id` says with no ownership check. Self-funded, so impact is low, but validate ownership at order creation.
4. **Containers run as root** — [apps/api/Dockerfile](apps/api/Dockerfile) has no `USER` directive, and neither does the web image. Combined with #5 this widens any RCE. Add `USER node`.
5. **Puppeteer runs with `--no-sandbox`** — [resumeGenerator.ts:165](apps/api/src/services/resumeGenerator.ts#L165). The HTML is properly escaped via `esc()`, so this is not currently reachable, but a renderer bug becomes host RCE. Run Chromium as a non-root user with the sandbox enabled, or isolate PDF generation in its own container.
6. **Signup/email tokens are replayable within their TTL** — [otp.ts:261-276](apps/api/src/services/otp.ts#L261-L276), [emailOtp.ts:152-168](apps/api/src/services/emailOtp.ts#L152-L168). A 10/15-minute JWT proving OTP ownership is not single-use and carries no jti. Bound to one mobile/email, so impact is small. Add a nonce consumed on `/register`.
7. **Email OTP purpose is not bound to the code** — `email_otp_codes` stores no `purpose`, so a code emailed as *"password reset"* is accepted by `/register` and vice versa ([emailOtp.ts:107-144](apps/api/src/services/emailOtp.ts#L107-L144)). Add a `purpose` column and check it.
8. **Password reset does not revoke existing sessions** — [auth.ts:308-330](apps/api/src/routes/auth.ts#L308-L330). After `updateUserById({ password })`, an attacker's pre-existing refresh token stays valid. Call Supabase's sign-out-all for that user.
9. **ARC partners set their registrants' passwords** — [partner.ts:74-78](apps/api/src/routes/partner.ts#L74-L78) passes `input.password` straight to `createUser`. The partner therefore knows the candidate's credentials and can log in as them indefinitely. Consider a forced first-login password reset.
10. **Weak fallback password on register** — [auth.ts:115](apps/api/src/routes/auth.ts#L115) uses `Math.random().toString(36).slice(2) + "Aa1!"` when no password is supplied. `Math.random` is not a CSPRNG. Use `crypto.randomBytes`.
11. **`ScheduleInterviewSchema.candidate_id` is unvalidated** against the application ([employer.ts:393-423](apps/api/src/routes/employer.ts#L393-L423)) — the application ownership *is* checked, but the interview row can name a different candidate. Data-integrity only.
12. **`OTP_PEPPER` does double duty** as the OTP hash pepper *and* the HMAC key for signup/email JWTs ([otp.ts:24-35](apps/api/src/services/otp.ts#L24-L35)). Rotating one forces the other. Split into two secrets.
13. **`GET /api/admin/jobs/run/:key`** ([admin.ts:735-741](apps/api/src/routes/admin.ts#L735-L741)) lets any admin trigger any cron. The switch has a safe `default`, so this is bounded, but it should be `super_admin`-only and rate-limited — `job_alert` fans out notifications to up to 5,000 candidates per invocation.
14. **Web middleware is a UX gate, not an auth gate** — [apps/web/middleware.ts:13](apps/web/middleware.ts#L13) only checks that *some* `sb-*` cookie exists. This is correct-by-design (the API enforces), but it means `/admin` and `/superadmin` shells render for any cookie-bearing visitor before the API 403s. Worth confirming no sensitive data is baked into those server components.

---

## 5. What is working well

Worth stating plainly, because these are the controls that keep everything above at "medium" instead of "critical":

- **RLS is complete and correct.** Every table in `public` has RLS enabled with deny-all for `anon`/`authenticated` (migration [0015_rls_lockdown.sql](packages/db/migrations/0015_rls_lockdown.sql) as a sweep, plus per-table policies in 0017/0018/0023/0029/0031). I verified every table created *after* 0015 — `employer_referrals`, `referral_redemptions`, `employer_interests`, `candidate_assisted_requests`, `bd_profiles`, `qr_payment_details` — also enables RLS. The public anon key in the browser bundle grants nothing.
- **No secrets in the repo.** `.env.local` is gitignored and has never been committed; a regex sweep of all tracked files and git history for JWTs, private keys, `sk_live`/`rzp_live`/`re_*`/`AIza*` patterns returned nothing. The deploy spec uses `type: SECRET` placeholders throughout.
- **Payment integrity.** Price is always re-read from `plans` server-side; `meta.amount` is never trusted. Activation is idempotent via `payment_activations`. UTR reuse is blocked by a partial unique index *and* an explicit conflict check. Screenshots live in a private bucket behind short-lived signed URLs.
- **PII masking by default.** Employer-facing application lists mask email/mobile unless a paid unlock exists, enforced server-side so the frontend never receives locked data. Resumes and photos are private-bucket + signed URL, never public URLs.
- **OTP implementation is solid.** `crypto.randomInt`, SHA-256 with a server pepper, timing-safe comparison, 5-attempt lockout, 3-sends-per-15-min per identifier *and* per-IP, 5–10 min TTL, daily janitor. The dev bypass is hard-gated on `NODE_ENV === "development"`, and `NODE_ENV=production` is set explicitly in [.do/app.image.yaml](.do/app.image.yaml) — so `123456` is inert in prod.
- **Webhooks fail closed.** Both the WATI webhook and the internal Postgres-trigger webhook return 503 when no secret is configured and compare tokens in constant time over the raw body.
- **IDOR guards on the application lifecycle.** `assertEmployerOwnsApplication` is applied consistently to shortlist/reject/hire/schedule-interview; `/matching/*` verifies job ownership; `/jobs/:id` refuses non-active jobs.
- **Zod strips unknown keys**, so no mass-assignment: `EmployerProfileSchema` cannot set `verification_status`, `CandidateProfileSchema` cannot set `credits` or `verified`.
- **Real audit trail** — append-only `activity_log` with daily integrity digests, plus explicit who-viewed-whom logging on every superadmin read.

---

## 6. Recommended order of work

**Before the next deploy**
1. Role-check `candidate_id` in `/unlock-contact` and `/download-cv` (§2.1) — one line, highest impact.
2. Bind the WhatsApp bot to the sender's number (§2.3).
3. `npm audit fix` for the non-breaking advisories (§3.7).
4. Generic 500s in production (§3.3).

**Within the sprint**
5. Atomic quota/credit/payout updates via conditional `UPDATE ... RETURNING` or an RPC (§2.2).
6. Admin-tier gating on destructive and financial routes (§3.1).
7. Security headers + CSP on the Next app; lock down `remotePatterns` (§3.4, §3.5).
8. Gate KYC photos behind the audited reveal path (§3.2).

**Backlog**
9. Encrypt Aadhaar/PAN at rest; sanitise CSV exports; non-root containers; split `OTP_PEPPER`; single-use OTP tokens; session revocation on password reset.

---

*No code was modified, committed, or pushed during this audit.*
