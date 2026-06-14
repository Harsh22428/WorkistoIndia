# Deploying WorkistoIndia to DigitalOcean App Platform

One app, one domain, auto-deploy on every push to **`main`**. A pre-deploy job
runs DB migrations before the new code goes live.

## How it fits together

```
            ┌─────────────────────── your app domain ───────────────────────┐
browser ───▶│  /api/*  ──▶ api component (Express, tsx, :4000)               │
            │  /*      ──▶ web component (Next.js, :3000)                    │
            └────────────────────────────────────────────────────────────────┘
on deploy:  db-migrate (PRE_DEPLOY job) runs `npm run db:migrate` first
```

Same origin → no CORS. The browser uses relative `/api/...` (because
`NEXT_PUBLIC_API_BASE_URL=""`), and App Platform routes `/api` to the API.

## One-time setup

1. **Install + auth doctl**
   ```bash
   # https://docs.digitalocean.com/reference/doctl/how-to/install/
   doctl auth init
   ```
2. **Create the app from the spec**
   ```bash
   doctl apps create --spec .do/app.yaml
   ```
   This connects the GitHub repo. You may need to authorize DO's GitHub app once.
3. **Set the real secret values.** In the spec they're `REPLACE_IN_DASHBOARD`.
   Set them in: **DO console → app → Settings → <component> → Environment Variables.**

   | Component | Secrets to set |
   |-----------|----------------|
   | `web` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` |
   | `api` | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `JWT_ISSUER`, `OTP_PEPPER`, `INTERNAL_WEBHOOK_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
   | `db-migrate` job | `SUPABASE_DB_URL` (the IPv4 transaction-pooler URL) |

   Values come from your current `.env.local`. **Never commit them.**
4. **Re-deploy** so the secrets take effect:
   ```bash
   doctl apps list                       # get the APP_ID
   doctl apps create-deployment <APP_ID>
   ```

## Custom domain (optional, recommended for Google OAuth)

- DO console → app → Settings → **Domains** → add e.g. `app.sharmaji.codes`,
  then point a CNAME at the App Platform target DO shows you.
- Add that URL to **Supabase → Auth → URL Configuration → Redirect URLs** (else
  Google sign-in breaks). Email/password + OTP work without it.
- Point the **Razorpay webhook** at `https://<your-domain>/api/payment/webhook`.

## After this is set up

- `git push origin main` → DO builds web + api, runs the migration job, then
  swaps in the new version. That's the "code changes go live" loop.
- Keep WIP on feature branches (e.g. `qa/smoke-test-fixes`) and **merge to `main`
  only when ready** — prod updates on merges, not every commit.
- Watch a deploy: `doctl apps logs <APP_ID> --type deploy --follow`
- Runtime logs: `doctl apps logs <APP_ID> <web|api> --follow`

## Gotchas baked into this setup

- **Migrations run first** (PRE_DEPLOY job) — this is what prevents the
  "code shipped ahead of its migrations → signup 500s" failure.
- **API runs via `tsx`**, not a `tsc` build — the monorepo's `tsc` output path
  isn't deploy-shaped, and `tsx` runs the TS directly (same as dev). `tsx` is a
  runtime dependency for this reason.
- **`RUN_CRON=1`** is set on the single API worker. If you scale `api` to >1
  instance, only ONE may have `RUN_CRON=1`, or cron jobs double-fire. The simple
  fix when scaling: move cron to a separate single-instance worker component.
- **`instance_size_slug: basic-xxs`** is the cheapest. If the web OOMs at
  runtime, bump it to `basic-xs`.
