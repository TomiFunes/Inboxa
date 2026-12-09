import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { getDb } from "@/lib/db";
import { saveUserLanguage, syncProfileLanguage } from "./profile";

const db = getDb();
let userId: string;

beforeEach(async () => {
  const user = await db.user.create({
    data: { email: `idioma-${crypto.randomUUID()}@inboxa.test`, name: "Ada Test" },
  });
  userId = user.id;
});

afterEach(async () => {
  await db.user.delete({ where: { id: userId } });
});

async function savedLanguage() {
  return (await db.user.findUniqueOrThrow({ where: { id: userId } })).language;
}

describe("idioma del perfil (integración)", () => {
  test("un usuario nuevo arranca en inglés", async () => {
    expect(await savedLanguage()).toBe("en");
  });

  test("guardarIdiomaDelUsuario lo cambia", async () => {
    await saveUserLanguage(userId, "es");
    expect(await savedLanguage()).toBe("es");
  });

  test("al iniciar sesión con la cookie es, el perfil pasa a es", async () => {
    await syncProfileLanguage(userId, "es");
    expect(await savedLanguage()).toBe("es");
  });

  test("sin cookie, el perfil no cambia", async () => {
    await saveUserLanguage(userId, "es");
    await syncProfileLanguage(userId, null);
    expect(await savedLanguage()).toBe("es");
  });

  test("con una cookie inválida, el perfil no cambia", async () => {
    await syncProfileLanguage(userId, "fr");
    expect(await savedLanguage()).toBe("en");
  });
});
