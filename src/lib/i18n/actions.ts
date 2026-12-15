"use server";

import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { LANGUAGE_COOKIE, parseLanguage, type Language } from "./languages";
import { saveUserLanguage } from "./profile";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * Changes the language: always in the cookie (it works without a session, for
 * example on /login) and, with a session, also in the profile (for what is written
 * in the user's Gmail). It is a Server Action: anyone can call it with any
 * value, so it is validated and an invalid value is ignored.
 */
export async function changeLanguage(value: string): Promise<void> {
  const language = await setLanguageCookie(value);
  if (!language) return;

  // If saving the profile fails, the interface still changes (it is already in the
  // cookie) and the profile is fixed on the next sign-in: not worth
  // breaking the page over it.
  try {
    const session = await getSession();
    if (session) {
      await saveUserLanguage(session.user.id, language);
    }
  } catch (error) {
    console.warn("[i18n] could not save it in the profile:", error);
  }
}

/**
 * Changes the language in the cookie only, never in the profile: for the demo,
 * where a signed-in visitor must not see their real profile (and their Gmail
 * labels) change.
 */
export async function changeCookieLanguage(value: string): Promise<void> {
  await setLanguageCookie(value);
}

async function setLanguageCookie(value: string): Promise<Language | null> {
  const language = parseLanguage(value);
  if (!language) return null;
  (await cookies()).set(LANGUAGE_COOKIE, language, {
    maxAge: ONE_YEAR_IN_SECONDS,
    sameSite: "lax",
    path: "/",
  });
  return language;
}
