import { beforeEach, describe, expect, it, vi } from "vitest";
import { textosDe } from "@/lib/idioma/textos";

const sesion = vi.hoisted(() => ({ verificarSesion: vi.fn() }));
const idioma = vi.hoisted(() => ({ obtenerIdioma: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));
const almacen = vi.hoisted(() => ({ agregar: vi.fn(), quitar: vi.fn() }));

vi.mock("@/lib/auth/sesion", () => sesion);
vi.mock("@/lib/idioma/servidor", () => idioma);
vi.mock("next/cache", () => cache);
vi.mock("@/lib/remitentes/almacen-prisma", () => ({
  AlmacenRemitentesPrisma: class {
    agregar = almacen.agregar;
    quitar = almacen.quitar;
  },
}));

const { agregarRemitente, quitarRemitente } = await import("./acciones-remitentes");

const formulario = (email: string) => {
  const form = new FormData();
  form.set("email", email);
  return form;
};
const inicial = { estado: "inicial" } as const;

describe("acciones de remitentes personales", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    sesion.verificarSesion.mockResolvedValue({ user: { id: "u1" } });
    idioma.obtenerIdioma.mockResolvedValue("en");
  });

  it("agrega la dirección normalizada para el usuario de la sesión", async () => {
    almacen.agregar.mockResolvedValue("agregado");
    expect(await agregarRemitente(inicial, formulario(" Mili@Gmail.com "))).toEqual({ estado: "ok" });
    expect(almacen.agregar).toHaveBeenCalledWith("u1", "mili@gmail.com");
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("uno repetido no es un error", async () => {
    almacen.agregar.mockResolvedValue("ya-estaba");
    expect(await agregarRemitente(inicial, formulario("mili@gmail.com"))).toEqual({ estado: "ok" });
  });

  it("un email inválido da error y no guarda nada", async () => {
    expect(await agregarRemitente(inicial, formulario("no-es-mail"))).toEqual({
      estado: "error",
      mensaje: textosDe("en").remitentes.emailInvalido,
    });
    expect(almacen.agregar).not.toHaveBeenCalled();
  });

  it("sin campo email también da error", async () => {
    expect(await agregarRemitente(inicial, new FormData())).toMatchObject({ estado: "error" });
  });

  it("al llegar al tope avisa en el idioma de la interfaz", async () => {
    idioma.obtenerIdioma.mockResolvedValue("es");
    almacen.agregar.mockResolvedValue("tope");
    expect(await agregarRemitente(inicial, formulario("a@b.com"))).toEqual({
      estado: "error",
      mensaje: textosDe("es").remitentes.tope,
    });
  });

  it("quitar usa el usuario de la sesión", async () => {
    await quitarRemitente("r1");
    expect(almacen.quitar).toHaveBeenCalledWith("u1", "r1");
    expect(cache.refresh).toHaveBeenCalled();
  });

  it("quitar ignora un id que no es texto (no llega a la base)", async () => {
    await quitarRemitente({ not: "" } as unknown as string);
    expect(almacen.quitar).not.toHaveBeenCalled();
  });

  it("sin sesión no toca nada", async () => {
    sesion.verificarSesion.mockRejectedValue(new Error("sin sesión"));
    await expect(agregarRemitente(inicial, formulario("a@b.com"))).rejects.toThrow();
    await expect(quitarRemitente("r1")).rejects.toThrow();
    expect(almacen.agregar).not.toHaveBeenCalled();
    expect(almacen.quitar).not.toHaveBeenCalled();
  });
});
