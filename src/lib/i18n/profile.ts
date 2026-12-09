import "server-only";
import { getDb } from "@/lib/db";
import { parseLanguage, type Language } from "./languages";

/** Guarda en el perfil el idioma elegido (lo usa el selector con sesión). */
export async function saveUserLanguage(
  userId: string,
  language: Language,
  db = getDb(),
): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { language } });
}

/**
 * Al iniciar sesión: si el navegador tiene un idioma elegido (cookie válida)
 * distinto del perfil, el perfil pasa a ese. Así, quien eligió "Español" en
 * /login recibe sus etiquetas y resúmenes en español.
 */
export async function syncProfileLanguage(
  userId: string,
  fromCookie: string | null | undefined,
  db = getDb(),
): Promise<void> {
  const language = parseLanguage(fromCookie);
  if (!language) return;
  // updateMany con condición: no escribe si ya coincide (sin leer antes).
  await db.user.updateMany({
    where: { id: userId, NOT: { language } },
    data: { language },
  });
}
