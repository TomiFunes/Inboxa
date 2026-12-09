import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { obtenerSesion } from "@/lib/auth/session";
import { COOKIE_IDIOMA, elegirIdioma, idiomaValido, type Idioma } from "./languages";
import { textosDe, type Textos } from "./texts";

/**
 * Idioma de la interfaz para esta request: cookie → perfil → inglés.
 * La sesión solo se consulta si la cookie no alcanza (ahorra un viaje a la base).
 * cache(): varias partes de la página lo piden y se resuelve una vez.
 */
export const obtenerIdioma = cache(async (): Promise<Idioma> => {
  const deCookie = (await cookies()).get(COOKIE_IDIOMA)?.value;
  if (idiomaValido(deCookie)) return elegirIdioma(deCookie, null);
  const sesion = await obtenerSesion();
  return elegirIdioma(null, sesion?.user.idioma);
});

/** Diccionario del idioma de la interfaz. */
export async function obtenerTextos(): Promise<Textos> {
  return textosDe(await obtenerIdioma());
}
