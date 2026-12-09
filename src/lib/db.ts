import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Creates a Prisma client connected to PostgreSQL.
 * The app uses Neon's POOLED URL (DATABASE_URL): the pooler lets many
 * server functions share a few connections to the database.
 */
export function createPrismaClient(
  connectionString: string | undefined = process.env.DATABASE_URL,
): PrismaClient {
  if (!connectionString) {
    throw new Error(
      "Missing DATABASE_URL environment variable. Copy .env.example to .env and fill it in.",
    );
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

// In development, Next reloads the modules on every change. Without this, each
// reload would open a new client and the database connections would run out.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Returns the app's shared client (created the first time).
 * It is a function and not a constant so that importing this module does not fail
 * when there is no database configured (for example, in the unit tests).
 */
export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}
