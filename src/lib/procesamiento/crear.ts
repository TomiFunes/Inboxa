import "server-only";
import { obtenerConectorDeCorreo } from "@/lib/correo/conector";
import { ClasificadorClaude } from "@/lib/ia/clasificador-claude";
import type { Idioma } from "@/lib/idioma/idiomas";
import { AlmacenPrisma } from "./almacen-prisma";
import { procesarBandeja, type ResultadoProcesamiento } from "./procesar-bandeja";

/**
 * Procesa la bandeja con las dependencias reales (Gmail, Claude, la base).
 * `idioma` es el del perfil. Devuelve null si el usuario no conectó su correo.
 */
export async function procesarBandejaDe(
  usuarioId: string,
  idioma: Idioma,
): Promise<ResultadoProcesamiento | null> {
  const conector = await obtenerConectorDeCorreo(usuarioId);
  if (!conector) return null;
  return procesarBandeja(usuarioId, idioma, {
    conector,
    clasificador: new ClasificadorClaude(),
    almacen: new AlmacenPrisma(),
  });
}
