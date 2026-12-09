// Interface languages. Pure functions: they do not depend on Next or React,
// so they work the same on the server, in the login hook and in the tests.

export type Language = "en" | "es";

export const LANGUAGES: readonly Language[] = ["en", "es"];

/** English by default: Inboxa is shown in a portfolio for recruiters. */
export const DEFAULT_LANGUAGE: Language = "en";

/** Cookie where the chosen language is stored (it works without signing in). */
export const LANGUAGE_COOKIE = "inboxa-language";

/** The value if it is a supported language; otherwise (old cookie, hand-made value), null. */
export function parseLanguage(value: unknown): Language | null {
  return LANGUAGES.find((language) => language === value) ?? null;
}

/**
 * Interface language: the cookie (what was chosen in this browser), otherwise
 * the profile (what was chosen in another browser), otherwise English.
 */
export function pickLanguage(fromCookie: unknown, fromProfile: unknown): Language {
  return parseLanguage(fromCookie) ?? parseLanguage(fromProfile) ?? DEFAULT_LANGUAGE;
}

/** Locale for Intl.DateTimeFormat for the language. */
export function dateLocale(language: Language): "en-US" | "es-AR" {
  return language === "es" ? "es-AR" : "en-US";
}
