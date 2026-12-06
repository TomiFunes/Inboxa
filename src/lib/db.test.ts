import { describe, expect, test } from "vitest";
import { crearPrismaClient } from "@/lib/db";

describe("crearPrismaClient", () => {
  test("sin DATABASE_URL falla con un mensaje que explica qué hacer", () => {
    expect(() => crearPrismaClient("")).toThrow(/DATABASE_URL/);
  });

  test("con una URL crea el cliente sin conectarse todavía", () => {
    // Prisma conecta recién en la primera consulta, así que una URL
    // de mentira alcanza para probar que el cliente se construye.
    const db = crearPrismaClient("postgresql://u:p@localhost:5432/prueba");
    expect(db).toBeDefined();
    expect(typeof db.usuario.findMany).toBe("function");
  });
});
