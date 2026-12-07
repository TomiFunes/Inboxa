// Idiomas de la interfaz. Funciones puras: no dependen de Next ni de React,
// así se usan igual en el servidor, en el hook de login y en los tests.

export type Idioma = "en" | "es";

export const IDIOMAS: readonly Idioma[] = ["en", "es"];

/** Inglés por defecto: Inboxa se muestra en un portfolio para reclutadores. */
export const IDIOMA_POR_DEFECTO: Idioma = "en";

/** Cookie donde se guarda el idioma elegido (funciona sin iniciar sesión). */
export const COOKIE_IDIOMA = "inboxa-idioma";

/** El valor si es un idioma soportado; si no (cookie vieja, valor a mano), null. */
export function idiomaValido(valor: unknown): Idioma | null {
  return IDIOMAS.find((idioma) => idioma === valor) ?? null;
}

/**
 * Idioma de la interfaz: la cookie (lo que eligió en este navegador), si no
 * el perfil (lo que eligió en otro navegador), si no inglés.
 */
export function elegirIdioma(deCookie: unknown, delPerfil: unknown): Idioma {
  return idiomaValido(deCookie) ?? idiomaValido(delPerfil) ?? IDIOMA_POR_DEFECTO;
}

/** Locale para Intl.DateTimeFormat según el idioma. */
export function localeDeFechas(idioma: Idioma): "en-US" | "es-AR" {
  return idioma === "es" ? "es-AR" : "en-US";
}
