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

describe("profile language (integration)", () => {
  test("a new user starts in English", async () => {
    expect(await savedLanguage()).toBe("en");
  });

  test("saveUserLanguage changes it", async () => {
    await saveUserLanguage(userId, "es");
    expect(await savedLanguage()).toBe("es");
  });

  test("signing in with the es cookie, the profile becomes es", async () => {
    await syncProfileLanguage(userId, "es");
    expect(await savedLanguage()).toBe("es");
  });

  test("without a cookie, the profile does not change", async () => {
    await saveUserLanguage(userId, "es");
    await syncProfileLanguage(userId, null);
    expect(await savedLanguage()).toBe("es");
  });

  test("with an invalid cookie, the profile does not change", async () => {
    await syncProfileLanguage(userId, "fr");
    expect(await savedLanguage()).toBe("en");
  });
});
