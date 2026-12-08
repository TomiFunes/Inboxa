import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ConectorEnMemoria } from "@/lib/correo/en-memoria";
import { ErrorDeConexionCorreo, type Mail } from "@/lib/correo/tipos";
import { ClasificadorFalso } from "@/lib/ia/clasificador";
import { AlmacenEnMemoria } from "@/lib/procesamiento/almacen";
import { AlmacenResumenesEnMemoria } from "./almacen";
import { procesarYResumir } from "./procesar-y-resumir";

const USUARIO = { id: "u1", zonaHoraria: "America/Argentina/Buenos_Aires" };
const AHORA = new Date("2026-12-08T12:00:00Z");

const mail = (id: string): Omit<Mail, "enlace"> => ({
  id,
  hiloId: `h-${id}`,
  de: "Boletín <b@x.com>",
  asunto: id,
  fecha: new Date(AHORA.getTime() - 3_600_000),
  extracto: "",
  cuerpoTexto: "Hola",
  carpetas: ["INBOX"],
});

function preparar(mails: Omit<Mail, "enlace">[]) {
  const conector = new ConectorEnMemoria(mails);
  const almacenResumenes = new AlmacenResumenesEnMemoria();
  const deps = {
    conector,
    clasificador: new ClasificadorFalso(() => ({
      carpeta: "notificaciones",
      confianza: "alta" as const,
      quePide: "",
      plazo: null,
    })),
    almacen: new AlmacenEnMemoria(),
    almacenResumenes,
    ahora: () => AHORA,
  };
  return { conector, almacenResumenes, deps };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("procesarYResumir", () => {
  test("con mails nuevos, ordena y deja el resumen", async () => {
    const { conector, deps } = preparar([mail("a")]);

    const r = await procesarYResumir(USUARIO, "en", deps);

    expect(r.resumen).toBe("entregado");
    expect(r.procesamiento.procesados).toBe(1);
    expect(conector.insertados()).toHaveLength(1);
  });

  test("el resumen insertado no se vuelve a procesar en la corrida siguiente", async () => {
    const { conector, deps } = preparar([mail("a")]);

    // El resumen se inserta con la hora real: las corridas van después.
    await procesarYResumir(USUARIO, "en", { ...deps, ahora: () => new Date(Date.now() + 60_000) });
    const segunda = await procesarYResumir(USUARIO, "en", {
      ...deps,
      ahora: () => new Date(Date.now() + 120_000),
    });

    expect(segunda.resumen).toBe("sin-mails");
    expect(segunda.procesamiento.procesados).toBe(0);
    expect(conector.insertados()).toHaveLength(1);
    // Y el resumen sigue en la bandeja de entrada.
    expect(conector.carpetasDe(conector.insertados()[0].id)).toContain("INBOX");
  });

  test("sin mails nuevos, no deja resumen", async () => {
    const { conector, deps } = preparar([]);

    const r = await procesarYResumir(USUARIO, "en", deps);

    expect(r.resumen).toBe("sin-mails");
    expect(conector.insertados()).toEqual([]);
  });

  test("si falla el resumen, la bandeja igual queda ordenada y no se propaga", async () => {
    const { conector, deps } = preparar([mail("a")]);
    conector.insertarEnBandeja = async () => {
      throw new Error("Gmail respondió 500");
    };

    const r = await procesarYResumir(USUARIO, "en", deps);

    expect(r.resumen).toBe("fallo");
    expect(r.procesamiento.procesados).toBe(1);
    expect(conector.carpetasDe("a")).not.toContain("INBOX");
  });

  test("un error de conexión al procesar sí se propaga", async () => {
    const { conector, deps } = preparar([mail("a")]);
    conector.listarMailsDesde = async () => {
      throw new ErrorDeConexionCorreo("revocado");
    };

    await expect(procesarYResumir(USUARIO, "en", deps)).rejects.toBeInstanceOf(
      ErrorDeConexionCorreo,
    );
  });
});
