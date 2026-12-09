import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { obtenerDb } from "@/lib/db";
import type { AlmacenResumenes, DatosResumen, ResumenGuardado } from "./almacen";
import { contenidoParaGuardar, leerContenidoGuardado } from "./contenido-guardado";

/** El almacén real: tabla `resumenes` (y `mails_procesados.resumen_id`). */
export class AlmacenResumenesPrisma implements AlmacenResumenes {
  constructor(private readonly db: PrismaClient = obtenerDb()) {}

  async ultimaEtiqueta(usuarioId: string): Promise<string | null> {
    const ultimo = await this.db.resumen.findFirst({
      where: { usuarioId },
      orderBy: { creadoEn: "desc" },
      select: { etiquetaId: true },
    });
    return ultimo?.etiquetaId ?? null;
  }

  async guardar(usuarioId: string, datos: DatosResumen, mailIds: string[]): Promise<string> {
    // En una transacción: o queda el resumen con sus mails vinculados, o nada.
    return this.db.$transaction(async (tx) => {
      const resumen = await tx.resumen.create({
        data: { usuarioId, ...datos, contenido: contenidoParaGuardar(datos.contenido) },
        select: { id: true },
      });
      if (mailIds.length > 0) {
        await tx.mailProcesado.updateMany({
          where: { usuarioId, mailId: { in: mailIds } },
          data: { resumenId: resumen.id },
        });
      }
      return resumen.id;
    });
  }

  async mailsInsertados(usuarioId: string, mailIds: string[]): Promise<Set<string>> {
    if (mailIds.length === 0) return new Set();
    const filas = await this.db.resumen.findMany({
      where: { usuarioId, mailInsertadoId: { in: mailIds } },
      select: { mailInsertadoId: true },
    });
    return new Set(filas.map((f) => f.mailInsertadoId));
  }

  async ultimos(usuarioId: string, cantidad: number): Promise<ResumenGuardado[]> {
    const filas = await this.db.resumen.findMany({
      where: { usuarioId },
      orderBy: { creadoEn: "desc" },
      take: cantidad,
      select: { id: true, fecha: true, contenido: true, creadoEn: true },
    });
    return filas.map((f) => ({ ...f, contenido: leerContenidoGuardado(f.contenido) }));
  }
}
