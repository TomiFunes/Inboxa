import "server-only";
import { obtenerConectorDeCorreo } from "@/lib/correo/conector";
import { ClasificadorClaude } from "@/lib/ia/clasificador-claude";
import type { Idioma } from "@/lib/idioma/idiomas";
import { AlmacenRemitentesPrisma } from "@/lib/remitentes/almacen-prisma";
import { AlmacenResumenesPrisma } from "@/lib/resumen/almacen-prisma";
import type { UsuarioDelResumen } from "@/lib/resumen/entregar-resumen";
import { procesarYResumir, type ResultadoCorrida } from "@/lib/resumen/procesar-y-resumir";
import { AlmacenPrisma } from "./almacen-prisma";

/**
 * Ordena la bandeja y deja el resumen, con las dependencias reales (Gmail,
 * Claude, la base). `idioma` es el del perfil. Devuelve null si el usuario no
 * conectó su correo.
 */
export async function procesarBandejaDe(
  usuario: UsuarioDelResumen,
  idioma: Idioma,
): Promise<ResultadoCorrida | null> {
  const conector = await obtenerConectorDeCorreo(usuario.id);
  if (!conector) return null;
  return procesarYResumir(usuario, idioma, {
    conector,
    clasificador: new ClasificadorClaude(),
    almacen: new AlmacenPrisma(),
    almacenResumenes: new AlmacenResumenesPrisma(),
    remitentes: new AlmacenRemitentesPrisma(),
  });
}
