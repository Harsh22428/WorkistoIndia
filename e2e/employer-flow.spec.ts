import { test, expect } from "@playwright/test";

/**
 * Happy-path smoke: register an employer, post a job, and verify it appears.
 *
 * Prerequisites:
 *   1. web + API dev servers running.
 *   2. A fresh DB or at least no uniqueness collision on the generated email.
 */

const uniqueEmail = () => `emp_${Date.now()}@e2e.workisto.local`;

test("employer register → post job → job appears in listing", async ({ page }) => {
  // 1. Home loads
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Jobs/i }).first()).toBeVisible();

  // 2. Register as employer
  await page.goto("/register?role=employer");
  const email = uniqueEmail();
  await page.fill('input[type="email"], input[placeholder*="Email"i]', email);
  await page.fill('input[type="password"], input[placeholder*="Password"i]', "Secret123!");
  await page.getByPlaceholder(/company/i).first().fill("E2E Corp").catch(() => {});
  await page.getByRole("button", { name: /Register|Create Account/i }).click();

  // Sign in if registration didn't auto-sign-in
  if (await page.url().includes("/login")) {
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', "Secret123!");
    await page.getByRole("button", { name: /Login|Sign in/i }).click();
  }
  await expect(page).toHaveURL(/employer/);

  // 3. Post a job
  await page.goto("/employer/jobs/new");
  await page.getByPlaceholder(/title/i).first().fill("Senior React Developer");
  await page.getByPlaceholder(/location/i).first().fill("Bengaluru").catch(() => {});

  const salaryMin = page.locator('input[name*="salary_min"], input[placeholder*="min"i]').first();
  if (await salaryMin.count()) await salaryMin.fill("800000");

  const salaryMax = page.locator('input[name*="salary_max"], input[placeholder*="max"i]').first();
  if (await salaryMax.count()) await salaryMax.fill("1200000");

  await page.getByRole("button", { name: /Post|Submit|Publish/i }).click();

  // 4. Job appears in employer's job list
  await page.goto("/employer/jobs");
  await expect(page.getByText(/Senior React Developer/i)).toBeVisible();
});

test("employer can view their job applications list", async ({ page }) => {
  // Assumes the employer from the flow above or a seeded employer exists.
  // This test verifies the applications page renders without error.
  test.skip(!process.env.EMPLOYER_EMAIL, "Set EMPLOYER_EMAIL/EMPLOYER_PASSWORD to run employer auth checks");

  await page.goto("/login");
  await page.fill('input[type="email"]', process.env.EMPLOYER_EMAIL!);
  await page.fill('input[type="password"]', process.env.EMPLOYER_PASSWORD!);
  await page.getByRole("button", { name: /Login|Sign in/i }).click();
  await expect(page).toHaveURL(/employer/);

  await page.goto("/employer/applications");
  // Page renders — either a list or an empty state, not a 500.
  await expect(page.locator("main, [role='main']").first()).toBeVisible();
  await expect(page.getByText(/500|Internal Server Error/i)).not.toBeVisible();
});
