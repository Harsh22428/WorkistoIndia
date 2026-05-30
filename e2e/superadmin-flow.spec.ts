import { test, expect } from "@playwright/test";

/**
 * Superadmin forensic console — full journey + access gate.
 *
 * Prerequisites (the test does not create these):
 *   1. web + API dev servers running.
 *   2. A demo super_admin exists: `SEED_DEMO_SUPERADMIN=true npm run db:seed:superadmin`
 *      (defaults: superadmin@workistoindia.com / Demo@Superadmin#2026).
 *   3. Migration 0005 applied: `npm run db:migrate`.
 *
 * Override credentials with env: SA_EMAIL, SA_PASSWORD.
 * A plain (non-super) admin for the 403 check: ADMIN_EMAIL, ADMIN_PASSWORD.
 */

const SA_EMAIL = process.env.SA_EMAIL ?? "superadmin@workistoindia.com";
const SA_PASSWORD = process.env.SA_PASSWORD ?? "Demo@Superadmin#2026";

async function login(page: any, email: string, password: string) {
  await page.goto("/login?next=/superadmin");
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.getByRole("button", { name: /Login|Sign in/i }).click();
}

test("super_admin: login → overview → timeline → trace → partners → export", async ({ page }) => {
  await login(page, SA_EMAIL, SA_PASSWORD);
  await expect(page).toHaveURL(/superadmin/);

  // Overview KPIs render.
  await expect(page.getByText(/Total events/i)).toBeVisible();
  await expect(page.getByText(/Open anomaly flags/i)).toBeVisible();

  // Timeline renders and is filterable.
  await page.goto("/superadmin/timeline");
  await expect(page.getByRole("heading", { name: /Activity timeline/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Export CSV/i })).toBeVisible();

  // Partners (ARC) oversight.
  await page.goto("/superadmin/partners");
  await expect(page.getByRole("heading", { name: /Partners \(ARC\)/i })).toBeVisible();

  // Per-actor trace renders for the super_admin's own id (events from views).
  await page.goto("/superadmin/timeline");
  const firstActor = page.locator("a[href^='/superadmin/trace/']").first();
  if (await firstActor.count()) {
    await firstActor.click();
    await expect(page.getByRole("heading", { name: /Trace:/i })).toBeVisible();
  }
});

test("plain admin is denied /superadmin", async ({ page }) => {
  test.skip(!process.env.ADMIN_EMAIL, "Set ADMIN_EMAIL/ADMIN_PASSWORD to run the 403 gate check");
  await login(page, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await page.goto("/superadmin");
  // The layout calls /api/superadmin/me → 403 → redirect to /login.
  await expect(page).toHaveURL(/login/);
});
