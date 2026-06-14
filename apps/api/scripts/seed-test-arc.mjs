// Seed a registration_partner (ARC) test account with pre-verified mobile.
// Run from inside apps/api so @supabase/supabase-js resolves:
//   cd apps/api && node scripts/seed-test-arc.mjs
//
// Required env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from "@supabase/supabase-js";

const TEST_EMAIL = "qa.arc@workisto.test";
const TEST_PASSWORD = "ArcTest!234";
const TEST_MOBILE = "+919999900001";
const TEST_NAME = "QA ARC Partner";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

async function main() {
  let authUserId;

  // Look up by email first so re-running is idempotent.
  const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = list?.users?.find((u) => u.email === TEST_EMAIL);

  if (existing) {
    authUserId = existing.id;
    await admin.auth.admin.updateUserById(authUserId, {
      password: TEST_PASSWORD,
      email_confirm: true,
      phone: TEST_MOBILE.replace(/^\+/, ""),
      phone_confirm: true,
    });
    console.log("Updated existing auth user:", authUserId);
  } else {
    const { data: created, error: cErr } = await admin.auth.admin.createUser({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
      email_confirm: true,
      phone: TEST_MOBILE.replace(/^\+/, ""),
      phone_confirm: true,
      user_metadata: { name: TEST_NAME, role: "registration_partner" },
    });
    if (cErr) { console.error("createUser failed:", cErr.message); process.exit(1); }
    authUserId = created.user.id;
    console.log("Created auth user:", authUserId);
  }

  // Upsert the public.users row with mobile_verified=true.
  const { data: userRow, error: uErr } = await admin
    .from("users")
    .upsert(
      {
        auth_id: authUserId,
        name: TEST_NAME,
        email: TEST_EMAIL,
        mobile: TEST_MOBILE,
        mobile_verified: true,
        role: "registration_partner",
        locale: "en",
      },
      { onConflict: "auth_id" },
    )
    .select()
    .single();
  if (uErr) { console.error("users upsert failed:", uErr.message); process.exit(1); }

  console.log("\nARC test account ready:");
  console.log("  email:    ", TEST_EMAIL);
  console.log("  password: ", TEST_PASSWORD);
  console.log("  mobile:   ", TEST_MOBILE);
  console.log("  role:     ", userRow.role);
  console.log("  users.id: ", userRow.id);
  console.log("\nLogin: /login then you'll land at /partner");
}

main().catch((e) => { console.error(e); process.exit(1); });
