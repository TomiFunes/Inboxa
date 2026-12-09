import { getSessionCookie } from "better-auth/cookies";

/** Routes that require being signed in (subroutes included). */
export const PROTECTED_ROUTES = ["/panel"] as const;

export function requiresLogin(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * The proxy's decision: send to /login?
 * It is an OPTIMISTIC check: it only looks at whether the cookie exists, not at
 * whether the session is still valid (verifySession() does that against the database).
 */
export function shouldRedirectToLogin(pathname: string, hasCookie: boolean): boolean {
  return requiresLogin(pathname) && !hasCookie;
}

/** Did the browser send Better Auth's session cookie? */
export function hasSessionCookie(request: Request): boolean {
  return getSessionCookie(request) !== null;
}
