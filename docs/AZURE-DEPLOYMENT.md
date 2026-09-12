# Azure Deployment — WorkistoIndia

Production runbook. Written 2026-09-13, after migrating off DigitalOcean.
Read this before touching infrastructure — several non-obvious Azure behaviours
below cost hours to rediscover.

**Live:** https://www.workistoindia.com

---

## 1. Why we left DigitalOcean

- DigitalOcean **left the GitHub Student Developer Pack on 1 Aug 2026** and retired
  the $200 credit retroactively — balances already in accounts were wiped.
- The DO app was gone by the time we migrated: `workistoindia-pbxvp.ondigitalocean.app`
  returned **NXDOMAIN**.
- The domain was already dead. Apex `A` records pointed at Cloudflare edge IPs
  (`162.159.140.98`, `172.66.0.96`) while nameservers were GoDaddy. Cloudflare only
  routes zones on *its* nameservers, so every request got **Cloudflare error 1001**.
  Those records had never worked.

Azure was chosen because the GitHub Student Pack includes **Azure for Students
($100, 12 months, no credit card)**, and Container Apps is the closest equivalent to
DO App Platform — serverless containers, same Dockerfiles, no application code changes.

---

## 2. Current resources

| Resource | Name | Notes |
|---|---|---|
| Subscription | `Azure for Students` | `e4210d67-04fc-4bee-9ad6-b9c01720d272` |
| Tenant | Default Directory | `7cde42b7-e21f-4f5d-bb6b-96fdd4582268` (MFA required) |
| Account | `harsh639284@gmail.com` | |
| Resource group | `workisto-rg` | created in `centralindia`, resources in `southeastasia` |
| Registry | `workistoacr.azurecr.io` | Basic SKU, admin user enabled |
| Env (web) | `workisto-env-std` | **WorkloadProfiles** mode, staticIp `20.43.188.38` |
| Env (API) | `workisto-env` | **Express** mode — see gotchas |
| Web app | `workisto-site` | `workisto-site.gentlemushroom-87a625ba.southeastasia.azurecontainerapps.io` |
| API app | `workisto-api` | `workisto-api.politeocean-070b109b.southeastasia.azurecontainerapps.io` |

**Region: Southeast Asia (Singapore).** India regions (`centralindia`, `southindia`)
are **blocked by Azure policy on student subscriptions** — as are `eastus` and
`westeurope`. Only `southeastasia` and `eastasia` were permitted. Supabase's pooler
is `aws-1-ap-southeast-1` (also Singapore), so the API sits next to its database.

### Sizing

| App | CPU | Memory | min/max replicas | Notes |
|---|---|---|---|---|
| `workisto-site` | 0.5 | 1.0 GiB | 1 / 3 | always-on, no cold starts |
| `workisto-api` | 0.5 | 1.0 GiB | 1 / 3 | always-on, `RUN_CRON=1` |

---

## 3. Architecture

```
Browser → https://www.workistoindia.com   (workisto-site, Next.js standalone)
            |
            +-- /*      rendered by Next
            +-- /api/*  Next rewrite --> workisto-api (Express)   [API_PROXY_TARGET]

workisto-api → Supabase (Postgres + Auth + Storage, ap-southeast-1)
```

`API_PROXY_TARGET` is **baked into the web image at build time** (see
`apps/web/next.config.mjs`). Changing the API hostname therefore requires a
**web image rebuild**, not just a config change.

`/health` lives at the API root, not under `/api`. `https://www.workistoindia.com/api/health`
returning 404 is correct — the real check is `<api-fqdn>/health`.

---

## 4. Secrets

**Runtime secrets are Container Apps secrets, NOT GitHub secrets.** 31 of them on
`workisto-api`, loaded once from `.env.local` (key names lowercased, `_` becomes `-`,
so `SUPABASE_SERVICE_ROLE_KEY` becomes secret `supabase-service-role-key`). A
compromised CI token cannot read them.

GitHub repo secrets (build/deploy only):

| Secret | Purpose |
|---|---|
| `AZURE_CREDENTIALS` | service principal `workisto-gh-deploy`, contributor on `workisto-rg` |
| `NEXT_PUBLIC_SUPABASE_URL` | baked into web image |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | baked into web image |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | baked into web image |
| `SUPABASE_DB_URL` *(optional)* | enables CI migrations; if unset they are skipped |

To re-create the service principal:

```bash
az ad sp create-for-rbac --name workisto-gh-deploy --role contributor \
  --scopes /subscriptions/e4210d67-04fc-4bee-9ad6-b9c01720d272/resourceGroups/workisto-rg \
  --json-auth
```

Paste the whole JSON into the `AZURE_CREDENTIALS` repo secret.

> `.do/app.image.yaml` is **stale** — it predates the UPI QR payment flow and lacks
> `QR_*` and `SUPABASE_STORAGE_BUCKET_PHOTOS`. Treat `.env.local` as the source of
> truth for env vars, never the DO spec.

---

## 5. DNS (GoDaddy — nameservers `ns13/ns14.domaincontrol.com`)

| Type | Name | Value |
|---|---|---|
| CNAME | `www` | `workisto-site.gentlemushroom-87a625ba.southeastasia.azurecontainerapps.io` |
| TXT | `asuid.www` | `933DB9ACA85D03C2A0EAF69030596A6D86FD8964729E3EBCC2D57346883E307D` |
| A | `@` | GoDaddy Forwarding IPs — **locked, do not edit** |

- Apex uses **GoDaddy Domain Forwarding** to `https://www.workistoindia.com` (301).
  The A records are owned by that service, hence "You can't modify records that have
  been applied by a product or service connected to your domain."
- The `asuid` verification ID is **subscription-scoped**, so it stays the same across
  apps — only the CNAME target changes if the app moves.
- TLS is an Azure **managed certificate**, free and auto-renewing.
- Apex forwarding targets `http://`, so there is one extra redirect hop.
- Now that `workisto-env-std` exposes `staticIp 20.43.188.38`, a real apex `A` record
  is possible if you would rather drop forwarding.

---

## 6. Gotchas (read this section)

### 6.1 Azure creates environments in "Express" mode by default

`properties.environmentMode` is `Express` unless you pass
`--environment-mode WorkloadProfiles`. Express blocks:

- **Custom domains** (`ExpressEnvironmentFeatureNotSupported`)
- **Jobs** (`ExpressEnvironmentResourceNotSupported`)
- **Revision suffixes** and **revision restart** (`InternalServerError`)
- Reports `staticIp` as empty

`--enable-workload-profiles` does **not** avoid this — it sets the profile type, not
the environment mode. Check with:

```bash
az containerapp env show -n <env> -g workisto-rg --query properties.environmentMode
```

`workisto-api` is still on an Express environment. Moving it would fix 6.2 and
re-enable Jobs, but changes the API hostname, so it **requires a web image rebuild**.

### 6.2 Env-var changes do NOT restart the replica on Express

Setting `RUN_CRON=1` updated the template but the running process kept the old value —
cron stayed off while everything *looked* correct. Always confirm the replica restarted:

```bash
az containerapp replica list -n workisto-api -g workisto-rg \
  --query "[].properties.createdTime"
```

If the timestamp predates your change, force a rollout by **swapping the image tag**
(`:latest` to `:<sha>` or back). Restart and revision-suffix are both blocked on Express.

### 6.3 Next.js standalone binds to `$HOSTNAME`

Container Apps injects `HOSTNAME` as the replica GUID, overriding the image's
`ENV HOSTNAME=0.0.0.0`. The server then tries to bind a name that does not resolve:

```
Error: getaddrinfo ENOTFOUND 4b6924a7-dddc-45c4-aec0-ef2521dc9f64
Failed to start server   -> CrashLoopBackOff
```

Fix is in `apps/web/Dockerfile`:
`CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node apps/web/server.js"]`.
Setting it in the startup shell beats the injected value. Harmless on DO and compose.

### 6.4 ACR Tasks is blocked on student subscriptions

`az acr build` fails with `TasksOperationsNotAllowed`. Images must be built elsewhere —
we use GitHub Actions runners. (Docker is not installed on the dev machine.)

### 6.5 `az --args` mangles multi-token arguments on Windows

`--args "-c","cmd"` becomes a single string `-c,cmd`, so `sh` never receives a valid
flag. Use an ARM PATCH instead:

```powershell
az rest --method PATCH `
  --url "https://management.azure.com$($app.id)?api-version=2024-03-01" `
  --body "@patch.json"
```

with `args` as a proper JSON array `["-c", "HOSTNAME=0.0.0.0 exec node apps/web/server.js"]`.

### 6.6 The free monthly grant is already consumed

Container Apps gives 180,000 vCPU-s / 360,000 GiB-s / 2M requests **per subscription**.
One always-on 0.5-vCPU container uses ~1,296,000 vCPU-s per month, roughly 7x the grant.
The API alone exhausts it, so the web app bills from its first second.

### 6.7 Scale-to-zero takes ~9 minutes, not 5

`cooldownPeriod` is 300s, but measured shutdown was **534s (8.9 min)** — the config
value excludes polling, graceful shutdown and deprovisioning. Both apps are now
`min-replicas 1`, so this no longer applies, but remember it if you ever go back to zero.

### 6.8 Cost data is hidden on student subscriptions

`az consumption usage list` returns rows with `pretaxCost: None`, and the Cost
Management API is unavailable. Check the balance in the portal:
**Subscriptions → Azure for Students → Overview**.

---

## 7. Common operations

Deploy: **GitHub → Actions → "Deploy to Azure Container Apps" → Run workflow.**

```bash
# Migrations (idempotent; only applies unapplied files)
npm run db:migrate            # reads SUPABASE_DB_URL from .env.local

# Logs -- `az containerapp logs show` is broken (KeyError: eventStreamEndpoint)
az monitor log-analytics query \
  --workspace 6a3bd3c3-9827-4e27-b444-f49076291532 \
  --analytics-query "ContainerAppConsoleLogs_CL | where ContainerAppName_s == 'workisto-api' | where TimeGenerated > ago(30m) | project TimeGenerated, Log_s | order by TimeGenerated desc | take 50"

# Health
curl -s -o /dev/null -w "%{http_code}\n" https://www.workistoindia.com/
curl -s https://workisto-api.politeocean-070b109b.southeastasia.azurecontainerapps.io/health

# Replica state -- is it actually running the config you set?
az containerapp replica list -n workisto-api -g workisto-rg -o table

# Scale
az containerapp update -n workisto-site -g workisto-rg --min-replicas 1 --max-replicas 3
```

Setting up a **new laptop**:

```bash
winget install -e --id Microsoft.AzureCLI
az login --tenant 7cde42b7-e21f-4f5d-bb6b-96fdd4582268   # MFA required
az account set --subscription e4210d67-04fc-4bee-9ad6-b9c01720d272
az extension add --name containerapp
az extension add --name log-analytics
```

Note: plain `az login` fails with `AADSTS50076` (MFA) and then "No subscriptions found".
You must pass `--tenant`.

You also need `.env.local` copied across — it is gitignored and is the source of truth
for all runtime configuration.

---

## 8. Cost

| Item | Estimate/month |
|---|---|
| `workisto-api` — 0.5 vCPU / 1 GiB always-on | ~$10–14 |
| `workisto-site` — 0.5 vCPU / 1 GiB always-on | ~$12–15 |
| ACR Basic (fixed, no free tier) | $5 |
| Log Analytics (first 5 GB free) | ~$0 |
| **Total** | **~$27–34** |

$100 student credit lasts roughly **3 months**. The credit also expires 12 months from
activation regardless of spend. The cheapest lever without reintroducing cold starts is
container *size* (0.25 vCPU / 0.5 GiB roughly halves an app's cost), not uptime.

---

## 9. Outstanding

- [ ] Merge `fix/web-hostname-bind` — until then the running web container depends on a
      hand-applied Azure command override; a freshly created app would crash-loop (6.3)
- [ ] Merge `ci/azure-deploy-fixes` — the workflow on `main` still targets the deleted
      `workisto-web` app
- [ ] Move `workisto-api` to `workisto-env-std` (fixes 6.1 and 6.2, re-enables Jobs;
      needs a web image rebuild because `API_PROXY_TARGET` is baked in)
- [ ] Puppeteer resume-PDF generation reported broken, never diagnosed. 1 GiB is tight
      for Chromium — `apps/api/src/services/resumeGenerator.ts`
- [ ] SMTP unset (`[notifications] SMTP_HOST not set`), so email notifications are
      disabled. OTP still works via WhatsApp/Resend.
- [ ] Razorpay is dormant (a comment only). Live payments are UPI QR + manual proof —
      `apps/api/src/routes/payment.ts`, `QR_*` env vars.
