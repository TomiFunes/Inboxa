import { beforeEach, describe, expect, it, vi } from "vitest";
import { textsFor } from "@/lib/i18n/texts";

const session = vi.hoisted(() => ({ verifySession: vi.fn() }));
const language = vi.hoisted(() => ({ getLanguage: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));
const store = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn() }));

vi.mock("@/lib/auth/session", () => session);
vi.mock("@/lib/i18n/server", () => language);
vi.mock("next/cache", () => cache);
vi.mock("@/lib/senders/prisma-store", () => ({
  PrismaSenderStore: class {
    add = store.add;
    remove = store.remove;
  },
}));

const { addSender, removeSender } = await import("./sender-actions");

const formWith = (email: string) => {
  const form = new FormData();
  form.set("email", email);
  return form;
};
const initial = { status: "idle" } as const;

describe("personal sender actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.verifySession.mockResolvedValue({ user: { id: "u1" } });
    language.getLanguage.mockResolvedValue("en");
  });

  it("adds the normalized address for the session user", async () => {
    store.add.mockResolvedValue("added");
    expect(await addSender(initial, formWith(" Mili@Gmail.com "))).toEqual({ status: "ok" });
    expect(store.add).toHaveBeenCalledWith("u1", "mili@gmail.com");
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("a repeated one is not an error", async () => {
    store.add.mockResolvedValue("already-added");
    expect(await addSender(initial, formWith("mili@gmail.com"))).toEqual({ status: "ok" });
  });

  it("an invalid email gives an error and saves nothing", async () => {
    expect(await addSender(initial, formWith("no-es-mail"))).toEqual({
      status: "error",
      message: textsFor("en").senders.invalidEmail,
    });
    expect(store.add).not.toHaveBeenCalled();
  });

  it("without an email field it also gives an error", async () => {
    expect(await addSender(initial, new FormData())).toMatchObject({ status: "error" });
  });

  it("on reaching the limit it warns in the interface language", async () => {
    language.getLanguage.mockResolvedValue("es");
    store.add.mockResolvedValue("limit");
    expect(await addSender(initial, formWith("a@b.com"))).toEqual({
      status: "error",
      message: textsFor("es").senders.limit,
    });
  });

  it("remove uses the session user", async () => {
    await removeSender("r1");
    expect(store.remove).toHaveBeenCalledWith("u1", "r1");
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("remove ignores an id that is not text (it never reaches the database)", async () => {
    await removeSender({ not: "" } as unknown as string);
    expect(store.remove).not.toHaveBeenCalled();
  });

  it("without a session it touches nothing", async () => {
    session.verifySession.mockRejectedValue(new Error("no session"));
    await expect(addSender(initial, formWith("a@b.com"))).rejects.toThrow();
    await expect(removeSender("r1")).rejects.toThrow();
    expect(store.add).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
  });
});
