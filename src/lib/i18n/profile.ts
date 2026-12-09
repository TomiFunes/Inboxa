import "server-only";
import { getDb } from "@/lib/db";
import { parseLanguage, type Language } from "./languages";

/** Saves the chosen language in the profile (used by the selector with a session). */
export async function saveUserLanguage(
  userId: string,
  language: Language,
  db = getDb(),
): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { language } });
}

/**
 * On sign-in: if the browser has a chosen language (valid cookie) different
 * from the profile, the profile switches to it. That way, whoever chose "Español" on
 * /login gets their labels and summaries in Spanish.
 */
export async function syncProfileLanguage(
  userId: string,
  fromCookie: string | null | undefined,
  db = getDb(),
): Promise<void> {
  const language = parseLanguage(fromCookie);
  if (!language) return;
  // updateMany with a condition: it does not write if it already matches (without reading first).
  await db.user.updateMany({
    where: { id: userId, NOT: { language } },
    data: { language },
  });
}
