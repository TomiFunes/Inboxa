import "server-only";
import { obtenerConectorDeCorreo } from "@/lib/mail/connector";
import { ClasificadorClaude } from "@/lib/ai/claude-classifier";
import type { Idioma } from "@/lib/i18n/languages";
import { AlmacenRemitentesPrisma } from "@/lib/senders/prisma-store";
import { AlmacenResumenesPrisma } from "@/lib/summary/prisma-store";
import type { UsuarioDelResumen } from "@/lib/summary/deliver-summary";
import { procesarYResumir, type ResultadoCorrida } from "@/lib/summary/process-and-summarize";
import { AlmacenPrisma } from "./prisma-store";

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
