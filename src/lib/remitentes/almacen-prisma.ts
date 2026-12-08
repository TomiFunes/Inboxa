import "server-only";
import { obtenerDb } from "@/lib/db";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  MAX_REMITENTES_PERSONALES,
  type AlmacenRemitentes,
  type ResultadoAgregar,
} from "./almacen";

/** El almacén real: tabla `remitentes_personales`. */
export class AlmacenRemitentesPrisma implements AlmacenRemitentes {
  private readonly tope: number;

  constructor(
    private readonly db: PrismaClient = obtenerDb(),
    { tope = MAX_REMITENTES_PERSONALES }: { tope?: number } = {},
  ) {
    this.tope = tope;
  }

  async listar(usuarioId: string) {
    return this.db.remitentePersonal.findMany({
      where: { usuarioId },
      select: { id: true, email: true },
      orderBy: { email: "asc" },
    });
  }

  async agregar(usuarioId: string, email: string): Promise<ResultadoAgregar> {
    const existente = await this.db.remitentePersonal.findUnique({
      where: { usuarioId_email: { usuarioId, email } },
      select: { id: true },
    });
    if (existente) return "ya-estaba";
    if ((await this.db.remitentePersonal.count({ where: { usuarioId } })) >= this.tope) {
      return "tope";
    }
    // El tope es aproximado si dos pedidos llegan a la vez (puede pasarse por uno).
    try {
      await this.db.remitentePersonal.create({ data: { usuarioId, email } });
      return "agregado";
    } catch (error) {
      // P2002 = otro pedido simultáneo la agregó primero: el índice único evitó el duplicado.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return "ya-estaba";
      }
      throw error;
    }
  }

  async quitar(usuarioId: string, id: string) {
    await this.db.remitentePersonal.deleteMany({ where: { id, usuarioId } });
  }
}
