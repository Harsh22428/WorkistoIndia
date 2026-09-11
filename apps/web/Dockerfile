# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────────────────────
# Web (Next.js) — multi-stage build producing a small standalone runtime image.
# Build context MUST be the monorepo root:  docker build -f apps/web/Dockerfile .
# ─────────────────────────────────────────────────────────────────────────────

# ── deps: install the full workspace (incl. devDeps) needed to build Next ──
FROM node:20-slim AS deps
WORKDIR /app
# Copy every workspace manifest so `npm ci` can resolve the lockfile.
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/db/package.json packages/db/package.json
# The web image never runs puppeteer — don't download Chromium here.
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN npm ci

# ── builder: compile the standalone Next.js server ──
FROM node:20-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* are inlined at BUILD time, and API_PROXY_TARGET is baked into the
# rewrite that proxies /api/* to the API service. Pass real values via build args
# (see docker-compose.yml). Defaults make `docker compose up` work out of the box.
ARG NEXT_PUBLIC_API_BASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=""
ARG NEXT_PUBLIC_RAZORPAY_KEY_ID=""
# Signup verification flow. "true" (default) = WhatsApp-first with email OTP
# fallback; pass "false" to bake an email-only build (instant rollback).
ARG NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY="true"
ARG API_PROXY_TARGET=http://api:4000
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_RAZORPAY_KEY_ID=$NEXT_PUBLIC_RAZORPAY_KEY_ID \
    NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY=$NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY \
    API_PROXY_TARGET=$API_PROXY_TARGET \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build:web

# ── runner: minimal image, just the standalone bundle + static assets ──
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# Standalone server (traced from the monorepo root) + static + public assets.
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public
EXPOSE 3000
# Next's standalone server binds to $HOSTNAME. Orchestrators that set HOSTNAME
# to the replica/pod id (Azure Container Apps, Kubernetes) override the ENV
# above, and the server then tries to bind a name that doesn't resolve:
#   Error: getaddrinfo ENOTFOUND <guid>  →  Failed to start server
# Setting it inside the shell at startup wins over the injected value.
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node apps/web/server.js"]
