// Idiomas de la interfaz. Funciones puras: no dependen de Next ni de React,
// así se usan igual en el servidor, en el hook de login y en los tests.

export type Language = "en" | "es";

export const LANGUAGES: readonly Language[] = ["en", "es"];

/** Inglés por defecto: Inboxa se muestra en un portfolio para reclutadores. */
export const DEFAULT_LANGUAGE: Language = "en";

/** Cookie donde se guarda el idioma elegido (funciona sin iniciar sesión). */
export const LANGUAGE_COOKIE = "inboxa-language";

/** El valor si es un idioma soportado; si no (cookie vieja, valor a mano), null. */
export function parseLanguage(value: unknown): Language | null {
  return LANGUAGES.find((language) => language === value) ?? null;
}

/**
 * Idioma de la interfaz: la cookie (lo que eligió en este navegador), si no
 * el perfil (lo que eligió en otro navegador), si no inglés.
 */
export function pickLanguage(fromCookie: unknown, fromProfile: unknown): Language {
  return parseLanguage(fromCookie) ?? parseLanguage(fromProfile) ?? DEFAULT_LANGUAGE;
}

/** Locale para Intl.DateTimeFormat según el idioma. */
export function dateLocale(language: Language): "en-US" | "es-AR" {
  return language === "es" ? "es-AR" : "en-US";
}
