import { beforeEach, describe, expect, it, vi } from "vitest";

const languageCookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
const session = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "inboxa-idioma" && languageCookie.value !== undefined
        ? { name: name, value: languageCookie.value }
        : undefined,
  }),
}));
vi.mock("@/lib/auth/session", () => session);

const { getLanguage } = await import("./server");

describe("obtenerIdioma", () => {
  beforeEach(() => {
    languageCookie.value = undefined;
    session.getSession.mockReset();
  });

  it("con la cookie es, devuelve es sin consultar la sesión", async () => {
    languageCookie.value = "es";
    expect(await getLanguage()).toBe("es");
    expect(session.getSession).not.toHaveBeenCalled();
  });

  it("sin cookie, usa el idioma del perfil", async () => {
    session.getSession.mockResolvedValue({ user: { language: "es" } });
    expect(await getLanguage()).toBe("es");
  });

  it("sin cookie ni sesión, inglés", async () => {
    session.getSession.mockResolvedValue(null);
    expect(await getLanguage()).toBe("en");
  });
});
