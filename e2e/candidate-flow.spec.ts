import { test, expect } from "@playwright/test";

/**
 * Happy-path smoke: register a candidate, visit a job, apply, and see the application.
 *
 * Assumes the web + API dev servers are running and at least one job is `active` + admin-
 * approved in the database. Populate with `npm run db:seed` and post a job from an
 * employer account first, or adjust the selectors below.
 */

const uniqueEmail = () => `cand_${Date.now()}@e2e.workisto.local`;

test("candidate register → apply → see status", async ({ page }) => {
  // 1. Home loads
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Jobs/i }).first()).toBeVisible();

  // 2. Register as a candidate
  await page.goto("/register?role=candidate");
  const email = uniqueEmail();
  await page.getByPlaceholder(/name/i).first().fill("E2E Candidate").catch(() => {});
  await page.fill('input[type="email"], input[placeholder*="Email"i]', email);
  await page.fill('input[type="password"], input[placeholder*="Password"i]', "Secret123!");
  await page.fill('input[placeholder*="Mobile"i]', `+9198${Math.floor(Math.random() * 9e7 + 1e7)}`);
  await page.getByRole("button", { name: /Register|Create Account/i }).click();

  // 3. Sign in (if registration didn't auto-sign-in)
  if (await page.url().includes("/login")) {
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', "Secret123!");
    await page.getByRole("button", { name: /Login|Sign in/i }).click();
  }
  await expect(page).toHaveURL(/candidate/);

  // 4. Go to jobs, click the first one, apply
  await page.goto("/jobs");
  const firstJob = page.locator("a[href^='/jobs/']").first();
  await expect(firstJob).toBeVisible();
  await firstJob.click();
  await page.getByRole("button", { name: /Apply/i }).click();

  // 5. Applications tracker shows at least one row
  await page.goto("/candidate/applications");
  await expect(page.getByText(/applied|viewed|shortlisted/i).first()).toBeVisible();
});
