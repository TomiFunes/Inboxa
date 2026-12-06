import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Crea un cliente de Prisma conectado a PostgreSQL.
 * La app usa la URL POOLED de Neon (DATABASE_URL): el pooler permite que
 * muchas funciones del servidor compartan pocas conexiones a la base.
 */
export function crearPrismaClient(
  connectionString: string | undefined = process.env.DATABASE_URL,
): PrismaClient {
  if (!connectionString) {
    throw new Error(
      "Falta la variable de entorno DATABASE_URL. Copiá .env.example a .env y completala.",
    );
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

// En desarrollo, Next recarga los módulos en cada cambio. Sin esto, cada
// recarga abriría un cliente nuevo y se agotarían las conexiones a la base.
const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Devuelve el cliente compartido de la app (lo crea la primera vez).
 * Es una función y no una constante para que importar este módulo no falle
 * cuando no hay base configurada (por ejemplo, en los tests unitarios).
 */
export function obtenerDb(): PrismaClient {
  if (!globalParaPrisma.prisma) {
    globalParaPrisma.prisma = crearPrismaClient();
  }
  return globalParaPrisma.prisma;
}
