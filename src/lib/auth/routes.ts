import { getSessionCookie } from "better-auth/cookies";

/** Rutas que exigen haber iniciado sesión (incluye sus subrutas). */
export const PROTECTED_ROUTES = ["/panel"] as const;

export function requiresLogin(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * Decisión del proxy: ¿mandar a /login?
 * Es un chequeo OPTIMISTA: solo mira si existe la cookie, no si la sesión
 * sigue vigente (eso lo hace verificarSesion() contra la base).
 */
export function shouldRedirectToLogin(pathname: string, hasCookie: boolean): boolean {
  return requiresLogin(pathname) && !hasCookie;
}

/** ¿El navegador mandó la cookie de sesión de Better Auth? */
export function hasSessionCookie(request: Request): boolean {
  return getSessionCookie(request) !== null;
}
