import { NextResponse, type NextRequest } from "next/server";
import { shouldRedirectToLogin, hasSessionCookie } from "@/lib/auth/routes";

// Next 16 proxy (formerly "middleware"): runs before every request that
// matches `matcher`. It only quickly redirects whoever has no cookie;
// the real security is in verifySession() (src/lib/auth/session.ts).
export function proxy(request: NextRequest) {
  if (shouldRedirectToLogin(request.nextUrl.pathname, hasSessionCookie(request))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // It has to be a literal value (Next reads it at build time), so it does not
  // reuse PROTECTED_ROUTES. Keep both in sync.
  matcher: ["/panel", "/panel/:path*"],
};
