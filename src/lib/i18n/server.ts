import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { LANGUAGE_COOKIE, pickLanguage, parseLanguage, type Language } from "./languages";
import { textsFor, type Texts } from "./texts";

/**
 * Idioma de la interfaz para esta request: cookie → perfil → inglés.
 * La sesión solo se consulta si la cookie no alcanza (ahorra un viaje a la base).
 * cache(): varias partes de la página lo piden y se resuelve una vez.
 */
export const getLanguage = cache(async (): Promise<Language> => {
  const fromCookie = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (parseLanguage(fromCookie)) return pickLanguage(fromCookie, null);
  const session = await getSession();
  return pickLanguage(null, session?.user.language);
});

/** Diccionario del idioma de la interfaz. */
export async function getTexts(): Promise<Texts> {
  return textsFor(await getLanguage());
}
