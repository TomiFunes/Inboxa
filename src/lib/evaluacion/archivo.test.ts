import { describe, expect, test } from "vitest";
import type { Mail } from "@/lib/correo/tipos";
import {
  armarArchivo,
  ErrorArchivoEvaluacion,
  leerArchivo,
  seleccionarParaEvaluar,
} from "./archivo";

const mail = (id: string, hora: number, opciones: Partial<Mail> = {}): Mail => ({
  id,
  hiloId: `h-${id}`,
  de: "Ana <ana@x.com>",
  asunto: `Asunto ${id}`,
  fecha: new Date(Date.UTC(2026, 11, 8, hora)),
  extracto: "",
  cuerpoTexto: `Cuerpo ${id}`,
  carpetas: ["INBOX"],
  enlace: `https://correo.test/${id}`,
  ...opciones,
});

describe("seleccionarParaEvaluar", () => {
  test("se queda con el más nuevo de cada conversación, los más nuevos primero", () => {
    const elegidos = seleccionarParaEvaluar(
      [
        mail("viejo", 8, { hiloId: "h1" }),
        mail("nuevo", 10, { hiloId: "h1" }),
        mail("otro", 9),
      ],
      new Set(),
      10,
    );
    expect(elegidos.map((m) => m.id)).toEqual(["nuevo", "otro"]);
  });

  test("excluye los ids indicados (los resúmenes de Inboxa)", () => {
    const elegidos = seleccionarParaEvaluar([mail("a", 8), mail("resumen", 9)], new Set(["resumen"]), 10);
    expect(elegidos.map((m) => m.id)).toEqual(["a"]);
  });

  test("respeta la cantidad", () => {
    const elegidos = seleccionarParaEvaluar([mail("a", 8), mail("b", 9), mail("c", 10)], new Set(), 2);
    expect(elegidos.map((m) => m.id)).toEqual(["c", "b"]);
  });
});

describe("armarArchivo", () => {
  test("trae las carpetas con su descripción y cada mail sin etiquetar", () => {
    const archivo = armarArchivo([mail("a", 8)]);

    expect(archivo.carpetas.map((c) => c.clave)).toEqual([
      "requiere_accion",
      "por_responder",
      "informativo",
      "administracion",
      "notificaciones",
      "newsletters",
      "personal",
    ]);
    expect(archivo.carpetas[3].descripcion).toContain("facturas");
    expect(archivo.mails).toEqual([
      {
        id: "a",
        de: "Ana <ana@x.com>",
        asunto: "Asunto a",
        fecha: "2026-12-08T08:00:00.000Z",
        cuerpo: "Cuerpo a",
        carpetaEsperada: null,
      },
    ]);
  });

  test("el cuerpo es lo que vería la IA: sin la respuesta citada", () => {
    const archivo = armarArchivo([
      mail("a", 8, { cuerpoTexto: "Dale, nos vemos.\n\nEl lun, Ana escribió:\n> hola" }),
    ]);
    expect(archivo.mails[0].cuerpo).toBe("Dale, nos vemos.");
  });
});

describe("leerArchivo", () => {
  const archivo = (mails: unknown) =>
    JSON.stringify({ ...armarArchivo([]), mails });
  const evaluado = (id: string, carpetaEsperada: string | null) => ({
    id,
    de: "Ana <ana@x.com>",
    asunto: `Asunto ${id}`,
    fecha: "2026-12-08T08:00:00.000Z",
    cuerpo: "Hola",
    carpetaEsperada,
  });

  test("separa los etiquetados y cuenta los que faltan", () => {
    const { casos, sinEtiqueta } = leerArchivo(
      archivo([evaluado("m1", "newsletters"), evaluado("m2", null), evaluado("m3", "requiere_accion")]),
    );
    expect(casos.map((c) => [c.id, c.carpetaEsperada])).toEqual([
      ["m1", "newsletters"],
      ["m3", "requiere_accion"],
    ]);
    expect(sinEtiqueta).toBe(1);
  });

  test("un JSON roto da un error que lo dice", () => {
    expect(() => leerArchivo("{ mails: [")).toThrow(ErrorArchivoEvaluacion);
    expect(() => leerArchivo("{ mails: [")).toThrow(/JSON/);
  });

  test("sin la lista de mails, error", () => {
    expect(() => leerArchivo(JSON.stringify({ carpetas: [] }))).toThrow(ErrorArchivoEvaluacion);
  });

  test("un campo que falta dice en qué mail, con su id", () => {
    const sinCarpeta: Partial<ReturnType<typeof evaluado>> = evaluado("m4", "newsletters");
    delete sinCarpeta.carpetaEsperada;
    const leer = () => leerArchivo(archivo([evaluado("m1", null), sinCarpeta]));
    expect(leer).toThrow(ErrorArchivoEvaluacion);
    expect(leer).toThrow(/mail #2/);
    expect(leer).toThrow(/m4/);
    expect(leer).toThrow(/carpetaEsperada/);
  });

  test("una fecha inválida se rechaza al leer, no como falla de la API", () => {
    const leer = () =>
      leerArchivo(archivo([{ ...evaluado("m5", "newsletters"), fecha: "ayer" }]));
    expect(leer).toThrow(ErrorArchivoEvaluacion);
    expect(leer).toThrow(/m5/);
    expect(leer).toThrow(/fecha/);
  });

  test("una carpeta inválida dice en qué mail está y cuáles valen", () => {
    const leer = () => leerArchivo(archivo([evaluado("m7", "facturas")]));
    expect(leer).toThrow(ErrorArchivoEvaluacion);
    expect(leer).toThrow(/m7/);
    expect(leer).toThrow(/facturas/);
    expect(leer).toThrow(/requiere_accion/);
  });
});
