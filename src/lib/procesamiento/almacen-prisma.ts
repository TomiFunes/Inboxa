import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { obtenerDb } from "@/lib/db";
import { CARPETAS_POR_DEFECTO, type ClaveCarpeta } from "./carpetas";
import {
  descripcionDe,
  type AlmacenProcesamiento,
  type CarpetaGuardada,
  type RegistroProcesado,
} from "./almacen";

/** El almacén real: tablas `carpetas` y `mails_procesados`. */
export class AlmacenPrisma implements AlmacenProcesamiento {
  constructor(private readonly db: PrismaClient = obtenerDb()) {}

  async asegurarCarpetas(usuarioId: string): Promise<CarpetaGuardada[]> {
    // upsert con update vacío: crea la que falta y no toca la que ya existe.
    await Promise.all(
      CARPETAS_POR_DEFECTO.map((definicion) =>
        this.db.carpeta.upsert({
          where: { usuarioId_clave: { usuarioId, clave: definicion.clave } },
          create: {
            usuarioId,
            clave: definicion.clave,
            quedaEnBandeja: definicion.quedaEnBandeja,
            orden: definicion.orden,
          },
          update: {},
        }),
      ),
    );
    const carpetas = await this.db.carpeta.findMany({
      where: { usuarioId, activa: true },
      orderBy: { orden: "asc" },
    });
    return carpetas.map((c) => ({
      id: c.id,
      clave: c.clave as ClaveCarpeta,
      descripcion: descripcionDe(c.clave),
      quedaEnBandeja: c.quedaEnBandeja,
      idEnProveedor: c.idEnProveedor,
    }));
  }

  async guardarIdEnProveedor(carpetaId: string, idEnProveedor: string) {
    await this.db.carpeta.update({ where: { id: carpetaId }, data: { idEnProveedor } });
  }

  async mailsYaProcesados(usuarioId: string, mailIds: string[]) {
    if (mailIds.length === 0) return new Set<string>();
    const filas = await this.db.mailProcesado.findMany({
      where: { usuarioId, mailId: { in: mailIds } },
      select: { mailId: true },
    });
    return new Set(filas.map((f) => f.mailId));
  }

  async hilosConRequiereAccion(usuarioId: string, hiloIds: string[]) {
    if (hiloIds.length === 0) return new Set<string>();
    const filas = await this.db.mailProcesado.findMany({
      where: {
        usuarioId,
        hiloId: { in: hiloIds },
        carpeta: { clave: "requiere_accion" },
      },
      select: { hiloId: true },
      distinct: ["hiloId"],
    });
    return new Set(filas.map((f) => f.hiloId));
  }

  async guardarProcesado(usuarioId: string, registro: RegistroProcesado) {
    try {
      await this.db.mailProcesado.create({ data: { usuarioId, ...registro } });
    } catch (error) {
      // P2002 = ya existe (usuarioId, mailId): otra corrida lo registró antes.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return;
      }
      throw error;
    }
  }
}

