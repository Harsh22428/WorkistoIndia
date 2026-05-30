# Tasks for you to complete

These are the things I cannot do from here — they need a dashboard login, a
network change, or a values decision from you. Do the **Blocking** section
first, in order; everything in §1.x of the audit (in code) is already fixed.

---

## 1. Blocking — do these first (10 min)

### 1.1 Switch `SUPABASE_DB_URL` to the Pooler URL

The current value in `.env.local` points at `db.<project>.supabase.co`,
which on Supabase free tier is **IPv6-only**. Your machine is IPv4 so any
direct Postgres connection (migrations, seed, BullMQ in future) fails with
`ENOTFOUND`. The pooler is IPv4 and works everywhere.

Steps:

1. Open https://supabase.com/dashboard → your project → **Project Settings → Database**.
2. Scroll to **Connection Pooling** (or **Connection string → Connection pooling**).
3. Copy the **Transaction pooler** URL. It looks like:
   ```
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
   ```
4. Open `.env.local` (repo root) and replace the value of `SUPABASE_DB_URL`
   with that string.
5. Verify the connection:
   ```powershell
   cd packages/db
   node -e "require('dotenv').config({path:'../../.env.local'}); const pg=require('pg'); const c=new pg.Client({connectionString:process.env.SUPABASE_DB_URL,ssl:{rejectUnauthorized:false}}); c.connect().then(()=>c.query('select 1')).then(r=>{console.log('OK',r.rows);return c.end()}).catch(e=>{console.error('FAIL',e.message);process.exit(1)})"
   ```
   You should see `OK [ { '?column?': 1 } ]`.

### 1.2 Run the new migration

Once 1.1 is green:

```powershell
npm run db:migrate
```

You should see:
```
↷ skip 0001_init.sql
↷ skip 0002_device_tokens_and_triggers.sql
↷ skip 0003_signup_free_credits.sql
→ apply 0004_payment_activations.sql
✓ 0004_payment_activations.sql
```

This creates the `payment_activations` table that powers the new idempotent
payment flow.

### 1.3 Add `RAZORPAY_WEBHOOK_SECRET` to `.env.local`

The new `POST /api/payment/webhook` route validates Razorpay's signature
against this secret. Without it the webhook returns 500.

Steps:

1. https://dashboard.razorpay.com → **Settings → Webhooks → Add New Webhook**.
2. **Webhook URL**: `https://<your-public-api-host>/api/payment/webhook`
   (for local dev use ngrok / cloudflared to expose `http://localhost:4000`).
3. **Active events** — tick at minimum:
   - `payment.captured`
   - `payment.failed`
4. **Secret**: type any strong random string (or click *Generate*). **Copy
   it**.
5. In `.env.local` add a new line:
   ```
   RAZORPAY_WEBHOOK_SECRET=<paste the secret here>
   ```
6. Restart the API.

### 1.4 Restart the API and web dev servers

The fixes to `last_login_at`, the cron gate, and the SMTP warning only
take effect on a fresh boot. From repo root:

```powershell
# Kill the existing dev process (port 4000) first.
npm run dev
```

Expect to see:
```
API listening on :4000
[cron] disabled (set RUN_CRON=1 to enable)
```

If you also want cron to run **on this single machine**, add `RUN_CRON=1`
to `.env.local` before restarting. In production set it on **exactly one**
worker so notifications don't fire 3× when you scale.

---

## 2. Configuration choices (when you're ready)

### 2.1 Configure Supabase Phone Auth (only if you want phone OTP today)

Phone OTP is delegated to Supabase, not implemented in our code. To make
`/api/auth/send-otp` actually send SMS:

1. https://supabase.com/dashboard → **Authentication → Providers → Phone**.
2. Toggle **Enable Phone provider**.
3. Pick a sub-provider (Twilio, MessageBird, Vonage, or Textlocal).
4. Plug in that provider's API credentials in the Supabase form.
5. Save.

If you instead want the **app** (not Supabase) to send SMS via your own
Twilio account, that's a code change — tell me and I'll wire it up.

### 2.2 Razorpay test cards (for verifying §1.2 fix)

Use these in test mode, **not** live mode:

| Card | Expiry | CVV | OTP |
|---|---|---|---|
| 4111 1111 1111 1111 | any future | 123 | 1234 |
| 5104 0600 0000 0008 | any future | 123 | 1234 |

After payment, confirm in Supabase:
- Row in `payments` with `payment_status='success'`.
- Row in `payment_activations` with `status='success'`.
- The plan side-effect happened (e.g. `candidate_profiles.boost_status=true`
  for a profile-boost plan).

### 2.3 Decide on email magic-link login (§1.6)

Right now the login page only supports email+password and phone OTP. Tell
me "yes, add it" and I'll add a third tab that calls
`supabase.auth.signInWithOtp({ email })` and routes through `/callback`.
About 25 lines of UI, no API changes.

---

## 3. Deferred until you said you'd add them ("rest of things")

These are the env keys still empty in `.env.local`. Each one unlocks one
notification channel; the app already has the code to use them.

### 3.1 Twilio (WhatsApp)

In `.env.local`:
```
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886   # or your approved sender
```

Get values from https://console.twilio.com → Account → API keys & tokens.
For the WhatsApp sender you need a **WhatsApp-enabled** Twilio number —
the sandbox number `+14155238886` works for testing.

Test after restart:
```powershell
# Replace <admin-jwt> and <user-id> with real values.
curl -X POST http://localhost:4000/api/notifications/send `
  -H "authorization: Bearer <admin-jwt>" `
  -H "content-type: application/json" `
  -d '{"user_id":<user-id>,"template_key":"app_shortlisted","data":{"job_title":"Test"}}'
```
Check Twilio console → Messaging → Logs.

### 3.2 Firebase Admin (push)

In `.env.local`:
```
FIREBASE_PROJECT_ID=<project-id>
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@<project-id>.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----\n"
```

Get them from https://console.firebase.google.com → Project Settings →
**Service accounts** → Generate new private key (downloads a JSON). The JSON
has `project_id`, `client_email`, `private_key` — paste those three in.

Note: **keep the `\n` literals** in `FIREBASE_PRIVATE_KEY` and wrap the
value in double quotes — the code converts them at runtime
(`notifications.ts:49`).

### 3.3 (Optional) WATI alternative for WhatsApp

If you ever switch from Twilio:
```
WHATSAPP_PROVIDER=wati
WATI_API_URL=https://live-server-XXXXX.wati.io/api/v1
WATI_API_TOKEN=<bearer-token>
```

---

## 4. End-to-end smoke test (run after the Blocking section)

Walk through this once on a clean dev environment to be sure nothing
silently broke. Each step should pass before you move on.

1. **Health** — `curl http://localhost:4000/health` → `{"ok":true,…}`.
2. **Register a candidate** via the web at http://localhost:3000/register.
   In Supabase: confirm rows in `users`, `candidate_profiles` (credits=5),
   `candidate_credit_ledger` (reason=`signup_bonus`).
3. **Log out, log back in (email+password)**. In Supabase confirm the
   `users.last_login_at` column has just updated — that proves the §1.1 fix
   reached prod.
4. **Post a job as an employer** → admin approves → candidate applies.
   Confirm a row in `applications`.
5. **Employer shortlists the application**. Confirm:
   - A new row in `notifications` for the candidate.
   - If you've configured SMTP: an email arrives.
   - If you've added Twilio (after §3.1): a WhatsApp message in Twilio logs.
6. **Buy a profile boost** with a Razorpay test card. Confirm:
   - `payments.payment_status='success'`.
   - `payment_activations.payment_id=<id>` with `status='success'`.
   - `candidate_profiles.boost_status=true`.
7. **Replay safety**: hit `/api/payment/verify` twice with the same body.
   Second call should return `activation: { status: 'skipped' }` — proves
   §1.2 idempotency works.

---

## 5. When you're done with §1–§3

Ping me with:
- "Magic link yes/no" (§2.3)
- "Want me to wire app-side Twilio for SMS OTP?" (yes/no — currently
  Supabase-managed, see §2.1)
- Any failures from the §4 smoke test (paste the error and I'll fix it)

I'll then move on to whatever you want next — Twilio templates, Firebase
push test, more cron jobs, etc.
