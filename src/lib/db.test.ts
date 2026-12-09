import { describe, expect, test } from "vitest";
import { createPrismaClient } from "@/lib/db";

describe("createPrismaClient", () => {
  test("without DATABASE_URL it fails with a message that explains what to do", () => {
    expect(() => createPrismaClient("")).toThrow(/DATABASE_URL/);
  });

  test("with a URL it creates the client without connecting yet", () => {
    // Prisma only connects on the first query, so a fake URL
    // is enough to check that the client gets built.
    const db = createPrismaClient("postgresql://u:p@localhost:5432/prueba");
    expect(db).toBeDefined();
    expect(typeof db.user.findMany).toBe("function");
  });
});
