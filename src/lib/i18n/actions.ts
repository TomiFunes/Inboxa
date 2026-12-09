"use server";

import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { LANGUAGE_COOKIE, parseLanguage } from "./languages";
import { saveUserLanguage } from "./profile";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * Cambia el idioma: siempre en la cookie (funciona sin sesión, por ejemplo en
 * /login) y, si hay sesión, también en el perfil (para lo que se escribe en el
 * Gmail del usuario). Es una Server Action: cualquiera puede llamarla con
 * cualquier valor, por eso se valida y un valor inválido se ignora.
 */
export async function changeLanguage(value: string): Promise<void> {
  const language = parseLanguage(value);
  if (!language) return;

  (await cookies()).set(LANGUAGE_COOKIE, language, {
    maxAge: ONE_YEAR_IN_SECONDS,
    sameSite: "lax",
    path: "/",
  });

  // Si falla guardar el perfil, la interfaz igual cambia (ya está en la
  // cookie) y el perfil se corrige en el próximo inicio de sesión: no vale
  // la pena romper la página por esto.
  try {
    const session = await getSession();
    if (session) {
      await saveUserLanguage(session.user.id, language);
    }
  } catch (error) {
    console.warn("[idioma] no se pudo guardar en el perfil:", error);
  }
}
