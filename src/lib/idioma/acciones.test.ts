import { beforeEach, describe, expect, it, vi } from "vitest";

const cookiesFalsas = vi.hoisted(() => ({ set: vi.fn() }));
const sesion = vi.hoisted(() => ({ obtenerSesion: vi.fn() }));
const perfil = vi.hoisted(() => ({ guardarIdiomaDelUsuario: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => cookiesFalsas }));
vi.mock("@/lib/auth/sesion", () => sesion);
vi.mock("@/lib/idioma/perfil", () => perfil);

const { cambiarIdioma } = await import("./acciones");

describe("cambiarIdioma", () => {
  beforeEach(() => {
    cookiesFalsas.set.mockReset();
    sesion.obtenerSesion.mockReset();
    perfil.guardarIdiomaDelUsuario.mockReset();
  });

  it("con sesión, escribe la cookie y el perfil", async () => {
    sesion.obtenerSesion.mockResolvedValue({ user: { id: "u1" } });

    await cambiarIdioma("es");

    expect(cookiesFalsas.set).toHaveBeenCalledWith("inboxa-idioma", "es", {
      maxAge: 31536000,
      sameSite: "lax",
      path: "/",
    });
    expect(perfil.guardarIdiomaDelUsuario).toHaveBeenCalledWith("u1", "es");
  });

  it("sin sesión, solo escribe la cookie", async () => {
    sesion.obtenerSesion.mockResolvedValue(null);

    await cambiarIdioma("es");

    expect(cookiesFalsas.set).toHaveBeenCalledOnce();
    expect(perfil.guardarIdiomaDelUsuario).not.toHaveBeenCalled();
  });

  it("si falla guardar el perfil, igual queda la cookie y no rompe la página", async () => {
    sesion.obtenerSesion.mockResolvedValue({ user: { id: "u1" } });
    perfil.guardarIdiomaDelUsuario.mockRejectedValue(new Error("base caída"));
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(cambiarIdioma("es")).resolves.toBeUndefined();

    expect(cookiesFalsas.set).toHaveBeenCalledOnce();
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it("un idioma inválido no escribe nada y no falla", async () => {
    sesion.obtenerSesion.mockResolvedValue({ user: { id: "u1" } });

    await expect(cambiarIdioma("xx")).resolves.toBeUndefined();

    expect(cookiesFalsas.set).not.toHaveBeenCalled();
    expect(perfil.guardarIdiomaDelUsuario).not.toHaveBeenCalled();
  });
});
