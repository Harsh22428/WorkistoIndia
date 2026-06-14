// Canonical API error codes the web client must distinguish.
//
// Auth-failure codes mean "you are not (properly) signed in" — the UI should send
// the user to /login. EVERY other code is an action-level failure that must be
// surfaced inline, so a signed-in user is never bounced out of the page. The
// distinction exists because conflating the two kicked logged-in candidates to
// the login screen whenever an action failed for a non-auth reason (e.g. they
// had already applied to the job). See apps/api/src/middleware/auth.ts for where
// these 401 codes are thrown.
export const AUTH_ERROR_CODES = [
  "missing_token",
  "invalid_token",
  "user_not_provisioned",
  "unauthenticated",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

/**
 * True when an API error code represents an authentication failure (the caller
 * should be redirected to /login). False for action-level errors such as
 * `already_applied` or `job_not_active`, which must be shown inline instead.
 */
export function isAuthErrorCode(code: string | undefined | null): boolean {
  return !!code && (AUTH_ERROR_CODES as readonly string[]).includes(code);
}
