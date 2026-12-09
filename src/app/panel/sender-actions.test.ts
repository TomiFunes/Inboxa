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
const initial = { status: "inicial" } as const;

describe("acciones de remitentes personales", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.verifySession.mockResolvedValue({ user: { id: "u1" } });
    language.getLanguage.mockResolvedValue("en");
  });

  it("agrega la dirección normalizada para el usuario de la sesión", async () => {
    store.add.mockResolvedValue("agregado");
    expect(await addSender(initial, formWith(" Mili@Gmail.com "))).toEqual({ status: "ok" });
    expect(store.add).toHaveBeenCalledWith("u1", "mili@gmail.com");
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("uno repetido no es un error", async () => {
    store.add.mockResolvedValue("ya-estaba");
    expect(await addSender(initial, formWith("mili@gmail.com"))).toEqual({ status: "ok" });
  });

  it("un email inválido da error y no guarda nada", async () => {
    expect(await addSender(initial, formWith("no-es-mail"))).toEqual({
      status: "error",
      message: textsFor("en").senders.invalidEmail,
    });
    expect(store.add).not.toHaveBeenCalled();
  });

  it("sin campo email también da error", async () => {
    expect(await addSender(initial, new FormData())).toMatchObject({ status: "error" });
  });

  it("al llegar al tope avisa en el idioma de la interfaz", async () => {
    language.getLanguage.mockResolvedValue("es");
    store.add.mockResolvedValue("tope");
    expect(await addSender(initial, formWith("a@b.com"))).toEqual({
      status: "error",
      message: textsFor("es").senders.limit,
    });
  });

  it("quitar usa el usuario de la sesión", async () => {
    await removeSender("r1");
    expect(store.remove).toHaveBeenCalledWith("u1", "r1");
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("quitar ignora un id que no es texto (no llega a la base)", async () => {
    await removeSender({ not: "" } as unknown as string);
    expect(store.remove).not.toHaveBeenCalled();
  });

  it("sin sesión no toca nada", async () => {
    session.verifySession.mockRejectedValue(new Error("sin sesión"));
    await expect(addSender(initial, formWith("a@b.com"))).rejects.toThrow();
    await expect(removeSender("r1")).rejects.toThrow();
    expect(store.add).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
  });
});
