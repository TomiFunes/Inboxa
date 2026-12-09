import "server-only";
import { obtenerDb } from "@/lib/db";
import { idiomaValido, type Idioma } from "./languages";

/** Guarda en el perfil el idioma elegido (lo usa el selector con sesión). */
export async function guardarIdiomaDelUsuario(
  usuarioId: string,
  idioma: Idioma,
  db = obtenerDb(),
): Promise<void> {
  await db.usuario.update({ where: { id: usuarioId }, data: { idioma } });
}

/**
 * Al iniciar sesión: si el navegador tiene un idioma elegido (cookie válida)
 * distinto del perfil, el perfil pasa a ese. Así, quien eligió "Español" en
 * /login recibe sus etiquetas y resúmenes en español.
 */
export async function sincronizarIdiomaDelPerfil(
  usuarioId: string,
  deCookie: string | null | undefined,
  db = obtenerDb(),
): Promise<void> {
  const idioma = idiomaValido(deCookie);
  if (!idioma) return;
  // updateMany con condición: no escribe si ya coincide (sin leer antes).
  await db.usuario.updateMany({
    where: { id: usuarioId, NOT: { idioma } },
    data: { idioma },
  });
}
