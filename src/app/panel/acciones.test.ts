import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorDeConexionCorreo } from "@/lib/correo/tipos";
import { ErrorDeConfiguracionIA } from "@/lib/ia/clasificador";
import { textosDe } from "@/lib/idioma/textos";

const sesion = vi.hoisted(() => ({ verificarSesion: vi.fn() }));
const crear = vi.hoisted(() => ({ procesarBandejaDe: vi.fn() }));
const idioma = vi.hoisted(() => ({ obtenerIdioma: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock("@/lib/auth/sesion", () => sesion);
vi.mock("@/lib/procesamiento/crear", () => crear);
vi.mock("@/lib/idioma/servidor", () => idioma);
vi.mock("next/cache", () => cache);

const { procesarAhora } = await import("./acciones");

const corrida = (resumen: "entregado" | "sin-mails" | "fallo") => ({
  procesamiento: {
    procesados: 1,
    movidos: 1,
    dudosos: 0,
    fallidos: 0,
    porCarpeta: { administracion: 1 },
    mails: [],
  },
  resumen,
});

describe("procesarAhora", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    sesion.verificarSesion.mockResolvedValue({
      user: { id: "u1", idioma: "es", zonaHoraria: "America/Argentina/Buenos_Aires" },
    });
    idioma.obtenerIdioma.mockResolvedValue("en");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("procesa con el idioma del perfil y responde en el de la interfaz", async () => {
    crear.procesarBandejaDe.mockResolvedValue(corrida("entregado"));

    expect(await procesarAhora()).toEqual({ estado: "ok", mensaje: "Sorted 1 email: 1 Admin" });
    expect(crear.procesarBandejaDe).toHaveBeenCalledWith(
      { id: "u1", zonaHoraria: "America/Argentina/Buenos_Aires" },
      "es",
    );
  });

  it("después de procesar, refresca la página para que la lista no muestre lo movido", async () => {
    crear.procesarBandejaDe.mockResolvedValue(corrida("entregado"));
    await procesarAhora();
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("si no se pudo dejar el resumen, lo avisa sin decir que todo falló", async () => {
    crear.procesarBandejaDe.mockResolvedValue(corrida("fallo"));

    expect(await procesarAhora()).toEqual({
      estado: "ok",
      mensaje: `Sorted 1 email: 1 Admin. ${textosDe("en").resumen.noSePudoEntregar}`,
    });
  });

  it("si falla, no refresca", async () => {
    crear.procesarBandejaDe.mockRejectedValue(new Error("500"));
    await procesarAhora();
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("sin correo conectado, pide conectarlo", async () => {
    crear.procesarBandejaDe.mockResolvedValue(null);
    expect(await procesarAhora()).toEqual({ estado: "reconectar" });
  });

  it("ErrorDeConexionCorreo → reconectar", async () => {
    crear.procesarBandejaDe.mockRejectedValue(new ErrorDeConexionCorreo("revocado"));
    expect(await procesarAhora()).toEqual({ estado: "reconectar" });
  });

  it("ErrorDeConfiguracionIA → error de configuración, sin el detalle interno", async () => {
    crear.procesarBandejaDe.mockRejectedValue(
      new ErrorDeConfiguracionIA("Falta CLAUDE_MODELO_CLASIFICACION"),
    );
    expect(await procesarAhora()).toEqual({
      estado: "error",
      mensaje: textosDe("en").procesar.errorConfiguracion,
    });
  });

  it("cualquier otro error → error genérico", async () => {
    crear.procesarBandejaDe.mockRejectedValue(new Error("Gmail respondió 500"));
    expect(await procesarAhora()).toEqual({
      estado: "error",
      mensaje: textosDe("en").procesar.errorGenerico,
    });
  });
});
