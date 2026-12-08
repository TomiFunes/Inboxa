import { describe, expect, test } from "vitest";
import type { ContenidoResumen, LineaResumen } from "./almacen";
import { armarResumen, nombreEtiquetaResumenes } from "./armar-resumen";

const linea = (opciones: Partial<LineaResumen> = {}): LineaResumen => ({
  mailId: "m1",
  remitente: "Ana López",
  asunto: "Presupuesto Q1",
  quePide: "approve the budget",
  plazo: "Friday",
  carpeta: "requiere_accion",
  enlace: "https://mail.google.com/mail/?authuser=yo%40x.com#all/h1",
  ...opciones,
});

const contenido = (c: Partial<ContenidoResumen> = {}): ContenidoResumen => ({
  requiereAccion: [],
  porResponder: [],
  ordenados: {},
  dudosos: [],
  ...c,
});

describe("armarResumen", () => {
  test("en inglés: asunto con la cantidad y la fecha, y la línea con su enlace", () => {
    const r = armarResumen(contenido({ requiereAccion: [linea()] }), "en", "2026-12-08");

    expect(r.asunto).toBe("Inboxa — 1 to act on today · Dec 8");
    expect(r.texto).toContain("Requires action today");
    expect(r.texto).toContain("Ana López — approve the budget (Friday)");
    expect(r.texto).toContain(linea().enlace);
  });

  test("sin plazo, la línea no lleva paréntesis", () => {
    const r = armarResumen(contenido({ requiereAccion: [linea({ plazo: null })] }), "en", "2026-12-08");
    expect(r.texto).toContain("Ana López — approve the budget\n");
  });

  test("si no pide nada concreto, la línea usa el asunto", () => {
    const r = armarResumen(contenido({ dudosos: [linea({ quePide: "", plazo: null })] }), "en", "2026-12-08");
    expect(r.texto).toContain("Ana López — Presupuesto Q1");
  });

  test("en español: asunto y títulos en español", () => {
    const r = armarResumen(
      contenido({ requiereAccion: [linea(), linea({ mailId: "m2" })] }),
      "es",
      "2026-12-08",
    );
    const fecha = new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date("2026-12-08T12:00:00Z"));

    expect(r.asunto).toBe(`Inboxa — 2 para hacer hoy · ${fecha}`);
    expect(r.texto).toContain("Requiere acción hoy");
  });

  test("sin nada urgente: asunto y una sola línea que lo dicen", () => {
    const r = armarResumen(contenido({ ordenados: { notificaciones: 3 } }), "en", "2026-12-08");

    expect(r.asunto).toBe("Inboxa — nothing urgent · Dec 8");
    expect(r.texto).toContain("Nothing urgent today.");
    expect(r.html).toContain("Nothing urgent today.");
  });

  test("las secciones vacías no aparecen", () => {
    const r = armarResumen(contenido({ requiereAccion: [linea()] }), "en", "2026-12-08");
    expect(r.texto).not.toContain("Not sure");
    expect(r.texto).not.toContain("To reply");
    expect(r.texto).not.toContain("Nothing urgent");
  });

  test("lo ordenado solo muestra cantidades con el nombre de cada carpeta", () => {
    const r = armarResumen(
      contenido({ ordenados: { newsletters: 9, notificaciones: 14 } }),
      "en",
      "2026-12-08",
    );
    // En el orden de las carpetas, no en el del objeto.
    expect(r.texto).toContain("14 Notifications · 9 Newsletters & promotions");
  });

  test("el HTML escapa lo que viene de los mails: no se puede inyectar HTML", () => {
    const r = armarResumen(
      contenido({
        requiereAccion: [
          linea({
            remitente: '<a href="http://malo">Gana</a>',
            quePide: '"><script>x</script>',
          }),
        ],
      }),
      "en",
      "2026-12-08",
    );

    expect(r.html).not.toContain("<script");
    expect(r.html).not.toContain('href="http://malo"');
    expect(r.html).toContain("&lt;script&gt;");
  });

  test("el HTML trae un enlace por línea y solo estilos en línea", () => {
    const r = armarResumen(contenido({ requiereAccion: [linea()] }), "en", "2026-12-08");

    expect(r.html).toContain(
      '<a href="https://mail.google.com/mail/?authuser=yo%40x.com#all/h1"',
    );
    expect(r.html).toContain(">open</a>");
    expect(r.html).not.toContain("<style");
  });
});

test("nombreEtiquetaResumenes va en el idioma del perfil", () => {
  expect(nombreEtiquetaResumenes("es")).toBe("Inboxa/Resúmenes");
  expect(nombreEtiquetaResumenes("en")).toBe("Inboxa/Summaries");
});
