import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { LANGUAGE_COOKIE, pickLanguage, parseLanguage, type Language } from "./languages";
import { textsFor, type Texts } from "./texts";

/**
 * Interface language for this request: cookie → profile → English.
 * The session is only queried if the cookie is not enough (saves a trip to the database).
 * cache(): several parts of the page ask for it and it is resolved once.
 */
export const getLanguage = cache(async (): Promise<Language> => {
  const fromCookie = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (parseLanguage(fromCookie)) return pickLanguage(fromCookie, null);
  const session = await getSession();
  return pickLanguage(null, session?.user.language);
});

/**
 * The cookie's language, or English. Never reads the session: for what runs
 * without one (the demo).
 */
export async function getCookieLanguage(): Promise<Language> {
  return pickLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value, null);
}

/** Dictionary for the interface language. */
export async function getTexts(): Promise<Texts> {
  return textsFor(await getLanguage());
}
