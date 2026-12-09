import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth/auth";

// Capa de acceso a datos (DAL) de la sesión, como recomienda la guía de
// autenticación de Next. Es la verificación REAL: consulta la base.
// El proxy (src/proxy.ts) solo hace un chequeo rápido de la cookie.
//
// cache() de React: si varias partes de una misma página piden la sesión,
// se consulta la base una sola vez por request.

/** Sesión actual, o null si no hay nadie logueado. */
export const getSession = cache(async () => {
  return getAuth().api.getSession({ headers: await headers() });
});

/**
 * Sesión actual; si no hay, redirige a /login.
 * Llamarla siempre antes de leer o modificar datos de un usuario.
 */
export const verifySession = cache(async () => {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
});
