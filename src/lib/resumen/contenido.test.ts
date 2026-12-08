import { describe, expect, test } from "vitest";
import type { Confianza } from "@/lib/ia/clasificador";
import type { ClaveCarpeta } from "@/lib/procesamiento/carpetas";
import type { MailDeLaCorrida } from "@/lib/procesamiento/procesar-bandeja";
import { contenidoDeResumen, fechaLocal, nombreDelRemitente } from "./contenido";

const mail = (
  mailId: string,
  carpeta: ClaveCarpeta | null,
  confianza: Confianza,
  remitente = "Ana López <ana@x.com>",
): MailDeLaCorrida => ({
  mailId,
  remitente,
  asunto: `Asunto ${mailId}`,
  carpeta,
  confianza,
  quePide: `Pide ${mailId}`,
  plazo: null,
  enlace: `https://correo.test/${mailId}`,
});

describe("contenidoDeResumen", () => {
  test("requiere acción va a su sección con cualquier confianza", () => {
    const c = contenidoDeResumen([mail("a", "requiere_accion", "baja")]);
    expect(c.requiereAccion.map((l) => l.mailId)).toEqual(["a"]);
    expect(c.dudosos).toEqual([]);
  });

  test("por responder va a su sección con cualquier confianza", () => {
    const c = contenidoDeResumen([mail("a", "por_responder", "media")]);
    expect(c.porResponder.map((l) => l.mailId)).toEqual(["a"]);
  });

  test("lo ordenado con confianza alta se cuenta por carpeta", () => {
    const c = contenidoDeResumen([
      mail("a", "notificaciones", "alta"),
      mail("b", "notificaciones", "alta"),
      mail("c", "newsletters", "alta"),
    ]);
    expect(c.ordenados).toEqual({ notificaciones: 2, newsletters: 1 });
    expect(c.dudosos).toEqual([]);
  });

  test("sin confianza alta o sin carpeta va a dudosos", () => {
    const c = contenidoDeResumen([mail("a", "informativo", "media"), mail("b", null, "baja")]);
    expect(c.dudosos.map((l) => l.mailId)).toEqual(["a", "b"]);
    expect(c.ordenados).toEqual({});
  });

  test("cada línea lleva el nombre del remitente y los datos del mail", () => {
    const [linea] = contenidoDeResumen([mail("a", "requiere_accion", "alta")]).requiereAccion;
    expect(linea).toEqual({
      mailId: "a",
      remitente: "Ana López",
      asunto: "Asunto a",
      quePide: "Pide a",
      plazo: null,
      carpeta: "requiere_accion",
      enlace: "https://correo.test/a",
    });
  });
});

describe("nombreDelRemitente", () => {
  test.each([
    ["Ana López <ana@x.com>", "Ana López"],
    ['"Banco" <no@b.com>', "Banco"],
    ["ana@x.com", "ana@x.com"],
    ["<ana@x.com>", "ana@x.com"],
  ])("%s → %s", (de, nombre) => {
    expect(nombreDelRemitente(de)).toBe(nombre);
  });
});

describe("fechaLocal", () => {
  test("usa el día local del usuario, no el de UTC", () => {
    // 02:30 UTC del 9 = 23:30 del 8 en Buenos Aires.
    expect(fechaLocal(new Date("2026-12-09T02:30:00Z"), "America/Argentina/Buenos_Aires")).toBe(
      "2026-12-08",
    );
  });
});
