// Seed a DEMO super_admin so the client can log into /superadmin with known
// credentials — WITHOUT a hardcoded backdoor. This creates a real Supabase Auth
// user and links the public.users row with admin_role='super_admin'.
//
// Q4 (go-live safety): only runs when SEED_DEMO_SUPERADMIN=true, and REFUSES in
// production. At go-live: rotate the password (or delete + recreate a real
// account) and leave SEED_DEMO_SUPERADMIN unset.
//
// Usage:
//   SEED_DEMO_SUPERADMIN=true npm run db:seed:superadmin
//   (optional) SUPERADMIN_DEMO_EMAIL=... SUPERADMIN_DEMO_PASSWORD=...

import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");
for (const candidate of [".env.local", ".env"]) {
  const p = resolve(repoRoot, candidate);
  if (existsSync(p)) { dotenv.config({ path: p }); break; }
}

if (process.env.SEED_DEMO_SUPERADMIN !== "true") {
  console.log("SEED_DEMO_SUPERADMIN is not 'true' — skipping demo super_admin seed.");
  process.exit(0);
}
if (process.env.NODE_ENV === "production") {
  console.error("REFUSING to seed a demo super_admin in production. Create the account manually and rotate credentials.");
  process.exit(1);
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DB_URL = process.env.SUPABASE_DB_URL;
if (!SUPABASE_URL || !SERVICE_KEY || !DB_URL) {
  console.error("Need SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_DB_URL in env.");
  process.exit(1);
}

const email = process.env.SUPERADMIN_DEMO_EMAIL ?? "superadmin@workistoindia.com";
const password = process.env.SUPERADMIN_DEMO_PASSWORD ?? "Demo@Superadmin#2026";

const authHeaders = {
  "Content-Type": "application/json",
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
};

async function findAuthUserByEmail(targetEmail) {
  // Best-effort: scan the first pages of the admin user list.
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers: authHeaders });
    if (!res.ok) break;
    const body = await res.json();
    const users = body.users ?? body ?? [];
    const hit = users.find((u) => (u.email ?? "").toLowerCase() === targetEmail.toLowerCase());
    if (hit) return hit.id;
    if (users.length < 200) break;
  }
  return null;
}

async function main() {
  // 1) Create (or find) the Supabase Auth user.
  let authId = null;
  const createRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: "Super Admin", role: "admin" },
    }),
  });

  if (createRes.ok) {
    authId = (await createRes.json()).id;
    console.log(`✓ created Supabase Auth user ${email}`);
  } else {
    const errText = await createRes.text();
    console.log(`auth user create returned ${createRes.status} (likely already exists): ${errText}`);
    authId = await findAuthUserByEmail(email);
    if (authId) console.log(`✓ found existing Supabase Auth user ${email}`);
    else console.warn(`! could not resolve auth_id for ${email}; users row will be upserted without it.`);
  }

  // 2) Upsert public.users with super_admin role.
  const client = new pg.Client({ connectionString: DB_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO public.users (auth_id, email, name, role, admin_role, status)
       VALUES ($1, $2, 'Super Admin', 'admin', 'super_admin', 'active')
       ON CONFLICT (email) DO UPDATE
         SET auth_id = COALESCE(EXCLUDED.auth_id, public.users.auth_id),
             role = 'admin', admin_role = 'super_admin', status = 'active'`,
      [authId, email]
    );
    console.log(`✓ public.users super_admin row ready for ${email}`);
  } finally {
    await client.end();
  }

  console.log("\nDEMO super_admin ready:");
  console.log(`  email:    ${email}`);
  console.log(`  password: ${password}`);
  console.log("  ROTATE this password before go-live and unset SEED_DEMO_SUPERADMIN.");
}

main().catch((e) => { console.error(e); process.exit(1); });
