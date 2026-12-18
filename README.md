# Jobodaya

Full-stack job portal — candidates, employers, partners, admin. AI-powered matching, ATS resume tools, Razorpay payments, commission-based partner network.

## Stack
- **Web:** Next.js 14 (App Router) + TypeScript + Tailwind + shadcn/ui + React Query + next-intl (EN/HI)
- **API:** Node.js + Express + TypeScript + zod
- **DB/Auth:** Supabase (Postgres + Auth + Storage)
- **Queue:** BullMQ + Redis + node-cron
- **Payments:** Razorpay
- **Notifications:** Nodemailer (email) + Twilio/WATI (WhatsApp) + Firebase (push)

## Monorepo Layout
```
apps/
  web/           Next.js frontend (all screens)
  api/           Express backend (REST + cron + queues)
  mobile/        React Native candidate app (Expo Go on Android)
packages/
  db/            Supabase SQL migrations + seed
  shared/        zod schemas, TS types, enums
  ui/            shared React components
infra/           docker-compose for local redis
```

## Quick Start
```bash
cp .env.example .env
npm install
# 1. Start local Supabase (requires supabase CLI): supabase start
# 2. Apply schema + seed:
npm run db:migrate
npm run db:seed
# 3. Run web (3000) + api (4000):
npm run dev
```

## Roles
`candidate`, `employer`, `admin`, `registration_partner`, `bd_partner`

## Mobile app on Windows

Use VS Code, Node.js and Expo Go for SDK 58 on a physical Android phone. Android Studio and Java are not required.

```powershell
npm.cmd ci
npm.cmd run mobile:setup
```

Fill in `apps/mobile/.env.local` with the API origin, Supabase URL and public key, and website origin. Setup keeps an existing environment file unchanged. Then run:

```powershell
npm.cmd run mobile:check
npm.cmd run mobile
```

Scan the terminal QR code with Expo Go on the same Wi-Fi. Use `npm.cmd run mobile -- --clear` after dependency or environment changes, or `npm.cmd run mobile:tunnel` if Metro cannot be reached over Wi-Fi. For public deployment connection checks, run `npm.cmd run mobile:check -- --network`.

See [the mobile setup guide](apps/mobile/README.md) for configuration, troubleshooting and optional native builds.

## Scripts
| Script | Purpose |
|---|---|
| `npm run dev` | web + api in parallel |
| `npm run build` | production builds |
| `npm run db:migrate` | apply SQL migrations |
| `npm run db:seed` | seed plans / templates / admin |
| `npm run typecheck` | all workspaces |

See `plans/fizzy-soaring-harp.md` for the full implementation plan.
