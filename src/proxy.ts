import { NextResponse, type NextRequest } from "next/server";
import { shouldRedirectToLogin, hasSessionCookie } from "@/lib/auth/routes";

// Proxy de Next 16 (antes "middleware"): corre antes de cada request que
// coincide con `matcher`. Solo redirige rápido a quien no tiene cookie;
// la seguridad real está en verificarSesion() (src/lib/auth/session.ts).
export function proxy(request: NextRequest) {
  if (shouldRedirectToLogin(request.nextUrl.pathname, hasSessionCookie(request))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Tiene que ser un valor literal (Next lo lee al compilar), por eso no
  // reutiliza RUTAS_PROTEGIDAS. Mantener ambos en sincronía.
  matcher: ["/panel", "/panel/:path*"],
};
