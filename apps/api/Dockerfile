# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────────────────────
# API (Express) — slim production image. Runs the TS entrypoint via tsx.
# Build context MUST be the monorepo root:  docker build -f apps/api/Dockerfile .
# ─────────────────────────────────────────────────────────────────────────────

# ── deps: PRODUCTION-only dependencies (drops typescript/vitest/playwright/…) ──
FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/db/package.json packages/db/package.json
# Don't pull puppeteer's bundled Chromium — we install system Chromium below.
ENV PUPPETEER_SKIP_DOWNLOAD=true
# --omit=dev: no devDependencies. tsx/dotenv are prod deps, so start:prod works.
RUN npm ci --omit=dev --workspace apps/api --workspace packages/shared --workspace packages/db \
 && rm -rf apps/web/node_modules \
 && npm cache clean --force

# Prune deps hoisted from the web app / root that the API never imports
# (verified: no `next`, client `firebase`, or web UI libs in apps/api/src).
# Separate layer = no network, so a flaky `npm ci` never re-runs this.
# Contained to this image only — source and lockfile are untouched.
RUN cd node_modules && rm -rf \
      next @next next-intl @swc \
      firebase @firebase \
      lucide-react recharts framer-motion react-dom @tanstack react-hook-form \
      @supabase/auth-helpers-nextjs @supabase/auth-helpers-shared @supabase/auth-helpers-react

# ── runner ──
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    API_PORT=4000 \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Chromium + fonts for the puppeteer resume-PDF generator.
# fonts-noto-core carries Devanagari so Hindi resumes render correctly.
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      ca-certificates \
      fonts-liberation \
      fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*

# Production node_modules (with workspace symlinks into packages/*) ...
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api ./apps/api
COPY --from=deps /app/packages/db ./packages/db
COPY --from=deps /app/packages/shared ./packages/shared
# ... plus only the workspaces the API actually runs — NOT apps/web source.
COPY package.json ./
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared
COPY packages/db ./packages/db
EXPOSE 4000
CMD ["npm", "--workspace", "apps/api", "run", "start:prod"]
