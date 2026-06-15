import { test, expect } from "@playwright/test";

/**
 * Auth flow smoke tests: login page renders, bad creds show an error,
 * and each role lands on the correct dashboard after sign-in.
 *
 * Prerequisites:
 *   1. web + API dev servers running.
 *   2. For role-redirect tests: set env vars for seeded accounts.
 *      CANDIDATE_EMAIL / CANDIDATE_PASSWORD
 *      EMPLOYER_EMAIL  / EMPLOYER_PASSWORD
 */

test("login page renders with email and password fields", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
  await expect(page.getByRole("button", { name: /Login|Sign in/i })).toBeVisible();
});

test("invalid credentials show an error message", async ({ page }) => {
  await page.goto("/login");
  await page.fill('input[type="email"]', "nobody@nowhere.invalid");
  await page.fill('input[type="password"]', "wrongpassword");
  await page.getByRole("button", { name: /Login|Sign in/i }).click();

  // Either stays on /login or shows an inline error — never redirects to a dashboard.
  await expect(page).not.toHaveURL(/candidate|employer|admin|partner/);
  // An error message is surfaced somewhere on the page.
  await expect(
    page.getByText(/invalid|incorrect|not found|error/i).first()
  ).toBeVisible({ timeout: 8000 });
});

test("register page is reachable and shows role options", async ({ page }) => {
  await page.goto("/register");
  // Role selection cards or a role query-param link should be present.
  await expect(
    page.getByText(/candidate|employer|partner|ARC/i).first()
  ).toBeVisible();
});

test("candidate login redirects to candidate dashboard", async ({ page }) => {
  test.skip(!process.env.CANDIDATE_EMAIL, "Set CANDIDATE_EMAIL/CANDIDATE_PASSWORD to run");
  await page.goto("/login");
  await page.fill('input[type="email"]', process.env.CANDIDATE_EMAIL!);
  await page.fill('input[type="password"]', process.env.CANDIDATE_PASSWORD!);
  await page.getByRole("button", { name: /Login|Sign in/i }).click();
  await expect(page).toHaveURL(/candidate/, { timeout: 10000 });
});

test("employer login redirects to employer dashboard", async ({ page }) => {
  test.skip(!process.env.EMPLOYER_EMAIL, "Set EMPLOYER_EMAIL/EMPLOYER_PASSWORD to run");
  await page.goto("/login");
  await page.fill('input[type="email"]', process.env.EMPLOYER_EMAIL!);
  await page.fill('input[type="password"]', process.env.EMPLOYER_PASSWORD!);
  await page.getByRole("button", { name: /Login|Sign in/i }).click();
  await expect(page).toHaveURL(/employer/, { timeout: 10000 });
});

test("unauthenticated user is redirected away from protected routes", async ({ page }) => {
  await page.goto("/candidate/dashboard");
  // Should land on login (or home), not the protected page.
  await expect(page).not.toHaveURL(/candidate\/dashboard/);
});
