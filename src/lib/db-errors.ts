/**
 * Prisma's "cannot use the database at all" codes: authentication (P1000, what a
 * changed or deleted Neon password or branch gives), unreachable host, timeouts,
 * missing database, access denied, TLS, connection closed. A query error such as
 * a unique constraint (P2002) is not here: the database answered.
 * https://www.prisma.io/docs/orm/reference/error-reference#common
 */
const OUTAGE_CODES = new Set(["P1000", "P1001", "P1002", "P1003", "P1008", "P1010", "P1011", "P1017"]);

/** The Prisma connection code of an outage, looking through `cause`; null otherwise. */
export function databaseErrorCode(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && OUTAGE_CODES.has(code)) return code;
    if (current.name === "PrismaClientInitializationError") return code ? String(code) : "init";
    current = current.cause;
  }
  return null;
}

/** True when the error means the app cannot reach or log in to the database. */
export function isDatabaseUnavailable(error: unknown): boolean {
  return databaseErrorCode(error) !== null;
}
