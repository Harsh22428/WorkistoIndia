import { describe, it, expect } from "vitest";
import { isAuthErrorCode, AUTH_ERROR_CODES } from "../apiErrors";

// Regression: ISSUE-001 — the job-detail Apply/Save buttons bounced the user to
// /login on ANY error. A signed-in candidate who re-applied (server returns
// `already_applied`) was kicked to the login screen instead of being told they
// had already applied. The fix routes only genuine auth-failure codes to /login;
// everything else is shown inline. isAuthErrorCode() is that gate.
//
// Found by /qa on 2026-06-03.
// Report: .gstack/qa-reports/qa-report-localhost-2026-06-03.md
describe("isAuthErrorCode", () => {
  it("treats genuine auth failures as auth errors (→ redirect to /login)", () => {
    expect(isAuthErrorCode("missing_token")).toBe(true);
    expect(isAuthErrorCode("invalid_token")).toBe(true);
    expect(isAuthErrorCode("user_not_provisioned")).toBe(true);
    expect(isAuthErrorCode("unauthenticated")).toBe(true);
  });

  it("does NOT treat action-level errors as auth errors (stay on page, show toast)", () => {
    // The exact regression: a duplicate application must not log the user out.
    expect(isAuthErrorCode("already_applied")).toBe(false);
    expect(isAuthErrorCode("job_not_active")).toBe(false);
    expect(isAuthErrorCode("validation_error")).toBe(false);
    expect(isAuthErrorCode("insufficient_credits")).toBe(false);
  });

  it("handles empty / missing codes safely", () => {
    expect(isAuthErrorCode("")).toBe(false);
    expect(isAuthErrorCode(undefined)).toBe(false);
    expect(isAuthErrorCode(null)).toBe(false);
  });

  it("keeps the auth-code set in sync with the documented contract", () => {
    expect([...AUTH_ERROR_CODES].sort()).toEqual(
      ["invalid_token", "missing_token", "unauthenticated", "user_not_provisioned"].sort(),
    );
  });
});
