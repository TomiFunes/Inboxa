import { describe, expect, test } from "vitest";
import { ConectorEnMemoria } from "@/lib/correo/en-memoria";
import type { MailDeLaCorrida } from "@/lib/procesamiento/procesar-bandeja";
import { AlmacenResumenesEnMemoria } from "./almacen";
import { armarResumen } from "./armar-resumen";
import { contenidoDeResumen, fechaLocal } from "./contenido";
import { entregarResumen } from "./entregar-resumen";

const USUARIO = { id: "u1", zonaHoraria: "America/Argentina/Buenos_Aires" };
// 02:30 UTC del 9 = 23:30 del 8 en Buenos Aires.
const AHORA = new Date("2026-12-09T02:30:00Z");

const mail = (mailId: string): MailDeLaCorrida => ({
  mailId,
  remitente: "Ana López <ana@x.com>",
  asunto: `Asunto ${mailId}`,
  carpeta: "requiere_accion",
  confianza: "alta",
  quePide: "Aprobar el presupuesto",
  plazo: null,
  enlace: `https://correo.test/${mailId}`,
});

function preparar() {
  const conector = new ConectorEnMemoria();
  const almacen = new AlmacenResumenesEnMemoria();
  return { conector, almacen, deps: { conector, almacen, ahora: () => AHORA } };
}

describe("entregarResumen", () => {
  test("sin mails no hace nada", async () => {
    const { conector, almacen, deps } = preparar();

    expect(await entregarResumen(USUARIO, "en", [], deps)).toBeNull();
    expect(conector.insertados()).toEqual([]);
    expect(conector.carpetas()).toEqual([]);
    expect(await almacen.ultimos(USUARIO.id, 1)).toEqual([]);
  });

  test("inserta el resumen con su etiqueta, lo guarda y vincula los mails", async () => {
    const { conector, almacen, deps } = preparar();
    const mails = [mail("m1"), mail("m2")];

    const id = await entregarResumen(USUARIO, "en", mails, deps);

    const [etiqueta] = conector.carpetas();
    expect(etiqueta.nombre).toBe("Inboxa/Summaries");
    const fecha = fechaLocal(AHORA, USUARIO.zonaHoraria);
    expect(fecha).toBe("2026-12-08");
    const armado = armarResumen(contenidoDeResumen(mails), "en", fecha);
    expect(conector.insertados()).toEqual([
      { id: expect.any(String), ...armado, carpetaId: etiqueta.id },
    ]);
    const [guardado] = await almacen.ultimos(USUARIO.id, 1);
    expect(guardado).toMatchObject({ id, fecha, contenido: contenidoDeResumen(mails) });
    expect(almacen.resumenDe(USUARIO.id, "m1")).toBe(id);
    expect(almacen.resumenDe(USUARIO.id, "m2")).toBe(id);
    expect(await almacen.ultimaEtiqueta(USUARIO.id)).toBe(etiqueta.id);
  });

  test("si cambia el idioma, renombra la misma etiqueta en vez de crear otra", async () => {
    const { conector, deps } = preparar();

    await entregarResumen(USUARIO, "en", [mail("m1")], deps);
    await entregarResumen(USUARIO, "es", [mail("m2")], deps);

    expect(conector.carpetas().map((c) => c.nombre)).toEqual(["Inboxa/Resúmenes"]);
    const [primero, segundo] = conector.insertados();
    expect(segundo.carpetaId).toBe(primero.carpetaId);
  });

  test("si falla la inserción, propaga el error y no guarda nada", async () => {
    const { conector, almacen, deps } = preparar();
    conector.insertarEnBandeja = async () => {
      throw new Error("Gmail respondió 500");
    };

    await expect(entregarResumen(USUARIO, "en", [mail("m1")], deps)).rejects.toThrow("500");
    expect(await almacen.ultimos(USUARIO.id, 1)).toEqual([]);
  });
});
