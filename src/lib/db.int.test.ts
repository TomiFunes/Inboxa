import { afterAll, describe, expect, test } from "vitest";
import { createPrismaClient } from "@/lib/db";

const db = createPrismaClient();
// A unique email per run, so it does not clash with data from other runs.
const email = `test-${Date.now()}@inboxa.test`;

afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe("database (integration)", () => {
  test("creates and reads a user with the default values", async () => {
    const created = await db.user.create({ data: { email, name: "Test" } });

    const loaded = await db.user.findUnique({ where: { email } });

    expect(loaded?.id).toBe(created.id);
    expect(loaded?.workStartTime).toBe("09:00");
    expect(loaded?.timeZone).toBe("America/Argentina/Buenos_Aires");
  });

  test("does not allow two users with the same email", async () => {
    await expect(db.user.create({ data: { email, name: "Test" } })).rejects.toThrow();
  });
});
