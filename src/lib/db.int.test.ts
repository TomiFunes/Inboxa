import { afterAll, describe, expect, test } from "vitest";
import { crearPrismaClient } from "@/lib/db";

const db = crearPrismaClient();
// Email único por corrida, para no chocar con datos de otras corridas.
const email = `test-${Date.now()}@inboxa.test`;

afterAll(async () => {
  await db.usuario.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe("base de datos (integración)", () => {
  test("crea y lee un usuario con los valores por defecto", async () => {
    const creado = await db.usuario.create({ data: { email, nombre: "Test" } });

    const leido = await db.usuario.findUnique({ where: { email } });

    expect(leido?.id).toBe(creado.id);
    expect(leido?.horaEntrada).toBe("09:00");
    expect(leido?.zonaHoraria).toBe("America/Argentina/Buenos_Aires");
  });

  test("no permite dos usuarios con el mismo email", async () => {
    await expect(db.usuario.create({ data: { email, nombre: "Test" } })).rejects.toThrow();
  });
});
