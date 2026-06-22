// Single source of truth for "which dashboard does this role belong to".
// Used by login/callback (where to send a user after auth) and DashShell
// (bounce a user who lands on a dashboard that isn't theirs).
//
// DB roles (public.users.role) vs UI "shell" groups don't map 1:1:
//   - registration_partner / bd_partner  → the shared /partner portal
//   - admin / super_admin                → the shared /admin console
// so keep the mapping here rather than scattering string checks.

export type ShellRole = "candidate" | "employer" | "partner" | "admin";

/** Home dashboard path for a given DB role. Unknown/missing → candidate. */
export function dashboardForRole(role?: string | null): string {
  switch (role) {
    case "employer":
      return "/employer";
    case "registration_partner":
    case "bd_partner":
      return "/partner";
    case "admin":
    case "super_admin":
      return "/admin";
    case "candidate":
    default:
      return "/candidate";
  }
}

/** Does a DB role belong to the area rendered by a DashShell `role` prop? */
export function roleMatchesShell(role: string | undefined | null, shell: ShellRole): boolean {
  switch (shell) {
    case "candidate":
      return role === "candidate";
    case "employer":
      return role === "employer";
    case "partner":
      return role === "registration_partner" || role === "bd_partner";
    case "admin":
      return role === "admin" || role === "super_admin";
    default:
      return false;
  }
}
