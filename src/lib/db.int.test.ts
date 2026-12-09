import { afterAll, describe, expect, test } from "vitest";
import { createPrismaClient } from "@/lib/db";

const db = createPrismaClient();
// Email único por corrida, para no chocar con datos de otras corridas.
const email = `test-${Date.now()}@inboxa.test`;

afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe("base de datos (integración)", () => {
  test("crea y lee un usuario con los valores por defecto", async () => {
    const created = await db.user.create({ data: { email, name: "Test" } });

    const loaded = await db.user.findUnique({ where: { email } });

    expect(loaded?.id).toBe(created.id);
    expect(loaded?.workStartTime).toBe("09:00");
    expect(loaded?.timeZone).toBe("America/Argentina/Buenos_Aires");
  });

  test("no permite dos usuarios con el mismo email", async () => {
    await expect(db.user.create({ data: { email, name: "Test" } })).rejects.toThrow();
  });
});
