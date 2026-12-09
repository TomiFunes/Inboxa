import "server-only";
import type { ResumenGuardado } from "./store";
import { AlmacenResumenesPrisma } from "./prisma-store";

/** El último resumen más los 14 anteriores, para el panel. */
export const RESUMENES_EN_EL_PANEL = 15;

export function ultimosResumenes(usuarioId: string): Promise<ResumenGuardado[]> {
  return new AlmacenResumenesPrisma().ultimos(usuarioId, RESUMENES_EN_EL_PANEL);
}
