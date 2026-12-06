import { getSessionCookie } from "better-auth/cookies";

/** Rutas que exigen haber iniciado sesión (incluye sus subrutas). */
export const RUTAS_PROTEGIDAS = ["/panel"] as const;

export function requiereLogin(pathname: string): boolean {
  return RUTAS_PROTEGIDAS.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );
}

/**
 * Decisión del proxy: ¿mandar a /login?
 * Es un chequeo OPTIMISTA: solo mira si existe la cookie, no si la sesión
 * sigue vigente (eso lo hace verificarSesion() contra la base).
 */
export function debeIrALogin(pathname: string, hayCookie: boolean): boolean {
  return requiereLogin(pathname) && !hayCookie;
}

/** ¿El navegador mandó la cookie de sesión de Better Auth? */
export function hayCookieDeSesion(request: Request): boolean {
  return getSessionCookie(request) !== null;
}
