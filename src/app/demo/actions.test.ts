import { beforeEach, describe, expect, test, vi } from "vitest";
import { textsFor } from "@/lib/i18n/texts";

// The demo has no session and no database: any call to them fails the test.
const forbidden = () => {
  throw new Error("the demo must not touch the session or the database");
};
vi.mock("@/lib/auth/session", () => ({ verifySession: vi.fn(forbidden), getSession: vi.fn(forbidden) }));
vi.mock("@/lib/db", () => ({ getDb: vi.fn(forbidden) }));

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}));

const actions = await import("./actions");

describe("demo actions", () => {
  beforeEach(() => jar.clear());

  test("Process now answers with the demo notice", async () => {
    expect(await actions.processDemo()).toEqual({
      status: "ok",
      message: textsFor("en").demo.notSaved,
    });
  });

  test("the forms answer with the demo notice as their error", async () => {
    const notSaved = { status: "error", message: textsFor("en").demo.notSaved };
    expect(await actions.saveDemoSchedule()).toEqual(notSaved);
    expect(await actions.saveDemoFolders()).toEqual(notSaved);
    expect(await actions.addDemoSender()).toEqual(notSaved);
    await expect(actions.removeDemoSender()).resolves.toBeUndefined();
  });

  test("the notice follows the language cookie", async () => {
    jar.set("inboxa-language", "es");
    expect(await actions.processDemo()).toEqual({
      status: "ok",
      message: textsFor("es").demo.notSaved,
    });
  });
});
