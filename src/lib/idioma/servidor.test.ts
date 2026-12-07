import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieIdioma = vi.hoisted(() => ({ valor: undefined as string | undefined }));
const sesion = vi.hoisted(() => ({
  obtenerSesion: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (nombre: string) =>
      nombre === "inboxa-idioma" && cookieIdioma.valor !== undefined
        ? { name: nombre, value: cookieIdioma.valor }
        : undefined,
  }),
}));
vi.mock("@/lib/auth/sesion", () => sesion);

const { obtenerIdioma } = await import("./servidor");

describe("obtenerIdioma", () => {
  beforeEach(() => {
    cookieIdioma.valor = undefined;
    sesion.obtenerSesion.mockReset();
  });

  it("con la cookie es, devuelve es sin consultar la sesión", async () => {
    cookieIdioma.valor = "es";
    expect(await obtenerIdioma()).toBe("es");
    expect(sesion.obtenerSesion).not.toHaveBeenCalled();
  });

  it("sin cookie, usa el idioma del perfil", async () => {
    sesion.obtenerSesion.mockResolvedValue({ user: { idioma: "es" } });
    expect(await obtenerIdioma()).toBe("es");
  });

  it("sin cookie ni sesión, inglés", async () => {
    sesion.obtenerSesion.mockResolvedValue(null);
    expect(await obtenerIdioma()).toBe("en");
  });
});
