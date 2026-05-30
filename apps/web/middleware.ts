import { NextResponse, type NextRequest } from "next/server";

// Light role-routing scaffold. Actual auth state lives in Supabase cookies; deeper role checks happen client-side after profile fetch.
// /superadmin is auth-gated here; the super_admin role check is enforced API-side
// (requireAdmin('super_admin')) and in the /superadmin layout (redirect on 403).
const PROTECTED_PREFIXES = ["/candidate", "/employer", "/partner", "/admin", "/superadmin"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  const hasAuth = req.cookies.has("sb-access-token") || req.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasAuth) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/candidate/:path*", "/employer/:path*", "/partner/:path*", "/admin/:path*", "/superadmin/:path*"],
};
