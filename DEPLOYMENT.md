# Deployment Guide — DigitalOcean (Droplet + PM2 + Nginx)

This guide deploys the Workistoindia monorepo to a single DigitalOcean Droplet
and keeps it in sync with GitHub.

## Stack overview

- **Monorepo** (npm workspaces):
  - `apps/web` — Next.js 14 (port **3000**)
  - `apps/api` — Express / TypeScript (port **4000**)
  - `packages/shared` — shared library
  - `packages/db` — Postgres migrations / seeds (`pg`)
- **External services**: Supabase (DB/Auth/Storage), DigitalOcean Managed Redis
  (BullMQ job queues), Razorpay, Twilio/WATI, Firebase Admin, SMTP.
- **Gotchas**:
  - The API uses **Puppeteer** → needs Chromium system libraries.
  - The cron worker runs only where `RUN_CRON=1` → set on **exactly one** API instance.
  - The API trusts a reverse proxy (`trust proxy`) → works behind Nginx.

---

## Part A — Create the Droplet

1. DigitalOcean → **Create → Droplets**.
2. Image: **Ubuntu 24.04 LTS**.
3. Plan: **Basic / Regular**, **≥ 2 GB RAM** (4 GB safer — Puppeteer + Next build).
4. Region: closest to users (e.g. Bangalore `BLR1`).
5. Authentication: **SSH key**.
6. Create and note the public IP.

---

## Part B — Base packages

```bash
ssh root@YOUR_DROPLET_IP

# Non-root deploy user
adduser deploy
usermod -aG sudo deploy
rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy
su - deploy

# Node 20 (matches engines ">=20")
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs git nginx

# PM2 process manager
sudo npm install -g pm2

# Chromium system libraries for Puppeteer
sudo apt-get install -y \
  ca-certificates fonts-liberation libasound2t64 libatk-bridge2.0-0 \
  libatk1.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libexpat1 \
  libgbm1 libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 \
  libx11-6 libxcomposite1 libxdamage1 libxext6 libxfixes3 libxrandr2 \
  libxkbcommon0 xdg-utils
```

---

## Part C — DigitalOcean Managed Redis

1. DigitalOcean → **Create → Databases → Redis**.
2. Same region as the droplet (lowest latency).
3. After provisioning: **Connection details → Connection string** (looks like
   `rediss://default:<password>@<host>:25061`). Note: managed Redis uses TLS
   (`rediss://`).
4. Under **Settings → Trusted Sources**, add your Droplet so only it can connect.
5. You'll paste this into `REDIS_URL` in Part E.

---

## Part D — Get the code onto the server

### Push local code to GitHub first (local machine, PowerShell)

```powershell
cd d:\Freelance\WorkistoIndia-main
git init
git add .
git commit -m "Initial commit"
# Create an empty repo on github.com, then:
git remote add origin https://github.com/<you>/workistoindia.git
git branch -M main
git push -u origin main
```

`.env.local` is git-ignored, so secrets are not pushed.

### Clone on the Droplet

```bash
cd /home/deploy
git clone https://github.com/<you>/workistoindia.git app
cd app
npm install        # installs all workspaces
```

---

## Part E — Environment & build

The API + db scripts read the **root** `.env.local`; Next.js reads
**`apps/web/.env.local`**.

```bash
cd /home/deploy/app
cp .env.example .env.local
nano .env.local
```

Production values in root `.env.local`:

```ini
NODE_ENV=production
API_PORT=4000
API_ORIGIN=https://api.yourdomain.com
WEB_ORIGIN=https://yourdomain.com
CORS_ALLOWED_ORIGINS=https://yourdomain.com
JWT_ISSUER=https://<project-ref>.supabase.co/auth/v1
RUN_CRON=1                                  # this single instance only
REDIS_URL=rediss://default:<pass>@<host>:25061   # DO Managed Redis string
TRUST_PROXY=1
# Supabase, Razorpay, SMTP, Twilio/WATI, Firebase keys ...
```

Web subset:

```bash
nano apps/web/.env.local
```

```ini
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_API_BASE_URL=https://api.yourdomain.com
NEXT_PUBLIC_RAZORPAY_KEY_ID=...
```

Run migrations (once) and build:

```bash
npm run db:migrate
# npm run db:seed                          # optional
# npm run -w packages/db seed:superadmin   # if needed
npm run build                              # shared -> web -> api
```

---

## Part F — Run with PM2

Create `/home/deploy/app/ecosystem.config.js`:

```js
module.exports = {
  apps: [
    {
      name: "workisto-api",
      cwd: "/home/deploy/app/apps/api",
      script: "dist/index.js",
      // API loads env via dotenv; point it at the root .env.local
      node_args: "-r dotenv/config",
      env: {
        NODE_ENV: "production",
        DOTENV_CONFIG_PATH: "/home/deploy/app/.env.local",
      },
    },
    {
      name: "workisto-web",
      cwd: "/home/deploy/app/apps/web",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      env: { NODE_ENV: "production" },
    },
  ],
};
```

```bash
cd /home/deploy/app
pm2 start ecosystem.config.js
pm2 save
pm2 startup        # run the command it prints
pm2 status
curl http://localhost:4000/health   # {"ok":true,...}
```

---

## Part G — Nginx reverse proxy + HTTPS

Point two DNS A-records at the Droplet IP: `yourdomain.com` and
`api.yourdomain.com`.

```bash
sudo nano /etc/nginx/sites-available/workisto
```

```nginx
server {
    server_name yourdomain.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
server {
    server_name api.yourdomain.com;
    client_max_body_size 12M;   # API accepts 10mb uploads
    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/workisto /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Free SSL
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d api.yourdomain.com
```

Set production webhook URLs in Razorpay (`/api/payment/webhook`) and your
WhatsApp provider to `https://api.yourdomain.com/...`.

---

## Part H — Sync GitHub with the Droplet

### Option 1 — GitHub Actions auto-deploy (recommended)

1. On the Droplet, create a deploy SSH key; add its **public** key to
   `~/.ssh/authorized_keys`. Add the **private** key + connection info as GitHub
   repo secrets: `SSH_HOST`, `SSH_USER` (`deploy`), `SSH_KEY`.
2. Add `.github/workflows/deploy.yml`:

```yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.SSH_HOST }}
          username: ${{ secrets.SSH_USER }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /home/deploy/app
            git pull origin main
            npm install
            npm run build
            pm2 reload ecosystem.config.js
            pm2 save
```

Now every `git push` to `main` redeploys automatically. Add `npm run db:migrate`
to the script only if you want migrations applied on every deploy.

### Option 2 — Manual pull script

`/home/deploy/app/deploy.sh`:

```bash
#!/usr/bin/env bash
set -e
cd /home/deploy/app
git pull origin main
npm install
npm run build
pm2 reload ecosystem.config.js
pm2 save
```

```bash
chmod +x deploy.sh
./deploy.sh   # run after each push
```

---

## Part I — Verify

```bash
pm2 status                          # both processes "online"
curl https://api.yourdomain.com/health
# open https://yourdomain.com
pm2 logs                            # watch for errors
```

## Troubleshooting

- **API can't read env vars** → confirm `DOTENV_CONFIG_PATH` points at the root
  `.env.local` and `-r dotenv/config` is in `node_args`.
- **Puppeteer launch fails** → a Chromium lib is missing; re-run the
  `apt-get install` list in Part B.
- **Redis connection refused** → ensure the Droplet is in Managed Redis
  **Trusted Sources** and `REDIS_URL` uses `rediss://`.
- **Cron jobs firing twice** → `RUN_CRON=1` must be set on only one instance.
- **CORS errors** → `CORS_ALLOWED_ORIGINS` must exactly match the web origin
  (scheme + host), comma-separated for multiple.

---

## Docker Compose deployment (DigitalOcean Droplet)

If you prefer running this stack with Docker on a Droplet, this repo now includes
`docker-compose.yml`, `Dockerfile.web`, and `Dockerfile.api`.

1. Create env files:
   - Root API env: `/home/deploy/app/.env.local`
   - Web env: `/home/deploy/app/apps/web/.env.local`
2. Ensure these are set for the web container:
   - `API_PROXY_TARGET=http://api:4000`
   - `NEXT_PUBLIC_API_BASE_URL=` (empty for same-origin `/api/...` calls)
3. Start:
   ```bash
   cd /home/deploy/app
   docker compose up -d --build
   ```
4. Verify:
   ```bash
   docker compose ps
   curl http://localhost:4000/health
   ```
