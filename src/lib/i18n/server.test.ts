import { beforeEach, describe, expect, it, vi } from "vitest";

// The cookies the browser sends, by name.
const jar = vi.hoisted(() => new Map<string, string>());
const session = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}));
vi.mock("@/lib/auth/session", () => session);

const { getLanguage } = await import("./server");

describe("obtenerIdioma", () => {
  beforeEach(() => {
    jar.clear();
    session.getSession.mockReset();
  });

  it("con la cookie es, devuelve es sin consultar la sesión", async () => {
    jar.set("inboxa-language", "es");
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

  it("ignores the old language cookie", async () => {
    jar.set("inboxa-idioma", "es");
    session.getSession.mockResolvedValue({ user: { language: "en" } });
    expect(await getLanguage()).toBe("en");
  });
});
