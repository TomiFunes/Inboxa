import { describe, expect, test } from "vitest";
import type { SummaryContent, SummaryLine } from "./store";
import { buildSummary, summariesLabelName } from "./build-summary";

const line = (options: Partial<SummaryLine> = {}): SummaryLine => ({
  mailId: "m1",
  sender: "Ana López",
  subject: "Presupuesto Q1",
  ask: "approve the budget",
  deadline: "Friday",
  folder: "requiere_accion",
  link: "https://mail.google.com/mail/?authuser=yo%40x.com#all/h1",
  ...options,
});

const content = (c: Partial<SummaryContent> = {}): SummaryContent => ({
  actionRequired: [],
  toReply: [],
  sorted: {},
  uncertain: [],
  ...c,
});

describe("armarResumen", () => {
  test("en inglés: asunto con la cantidad y la fecha, y la línea con su enlace", () => {
    const r = buildSummary(content({ actionRequired: [line()] }), "en", "2026-12-08");

    expect(r.subject).toBe("Inboxa — 1 to act on today · Dec 8");
    expect(r.text).toContain("Requires action today");
    expect(r.text).toContain("Ana López — approve the budget (Friday)");
    expect(r.text).toContain(line().link);
  });

  test("sin plazo, la línea no lleva paréntesis", () => {
    const r = buildSummary(content({ actionRequired: [line({ deadline: null })] }), "en", "2026-12-08");
    expect(r.text).toContain("Ana López — approve the budget\n");
  });

  test("si no pide nada concreto, la línea usa el asunto", () => {
    const r = buildSummary(content({ uncertain: [line({ ask: "", deadline: null })] }), "en", "2026-12-08");
    expect(r.text).toContain("Ana López — Presupuesto Q1");
  });

  test("en español: asunto y títulos en español", () => {
    const r = buildSummary(
      content({ actionRequired: [line(), line({ mailId: "m2" })] }),
      "es",
      "2026-12-08",
    );
    const date = new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date("2026-12-08T12:00:00Z"));

    expect(r.subject).toBe(`Inboxa — 2 para hacer hoy · ${date}`);
    expect(r.text).toContain("Requiere acción hoy");
  });

  test("sin nada urgente: asunto y una sola línea que lo dicen", () => {
    const r = buildSummary(content({ sorted: { notificaciones: 3 } }), "en", "2026-12-08");

    expect(r.subject).toBe("Inboxa — nothing urgent · Dec 8");
    expect(r.text).toContain("Nothing urgent today.");
    expect(r.html).toContain("Nothing urgent today.");
  });

  test("las secciones vacías no aparecen", () => {
    const r = buildSummary(content({ actionRequired: [line()] }), "en", "2026-12-08");
    expect(r.text).not.toContain("Not sure");
    expect(r.text).not.toContain("To reply");
    expect(r.text).not.toContain("Nothing urgent");
  });

  test("lo ordenado solo muestra cantidades con el nombre de cada carpeta", () => {
    const r = buildSummary(
      content({ sorted: { newsletters: 9, notificaciones: 14 } }),
      "en",
      "2026-12-08",
    );
    // En el orden de las carpetas, no en el del objeto.
    expect(r.text).toContain("14 Notifications · 9 Newsletters & promotions");
  });

  test("el HTML escapa lo que viene de los mails: no se puede inyectar HTML", () => {
    const r = buildSummary(
      content({
        actionRequired: [
          line({
            sender: '<a href="http://malo">Gana</a>',
            ask: '"><script>x</script>',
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
    const r = buildSummary(content({ actionRequired: [line()] }), "en", "2026-12-08");

    expect(r.html).toContain(
      '<a href="https://mail.google.com/mail/?authuser=yo%40x.com#all/h1"',
    );
    expect(r.html).toContain(">open</a>");
    expect(r.html).not.toContain("<style");
  });
});

test("nombreEtiquetaResumenes va en el idioma del perfil", () => {
  expect(summariesLabelName("es")).toBe("Inboxa/Resúmenes");
  expect(summariesLabelName("en")).toBe("Inboxa/Summaries");
});
