import { describe, expect, test } from "vitest";
import type { Metrics, CaseResult } from "./metrics";
import { formatReport } from "./report";

const movedCase: CaseResult = {
  evalCase: {
    id: "m1",
    from: "Jefa <jefa@x.com>",
    subject: "Aprobá el presupuesto hoy",
    date: "2026-12-08T08:00:00.000Z",
    body: "",
    expectedFolder: "requiere_accion",
  },
  got: { folder: "informativo", confidence: "alta", ask: "", deadline: null },
};

const metrics = (m: Partial<Metrics> = {}): Metrics => ({
  total: 5,
  failed: 0,
  hits: 2,
  byFolder: { requiere_accion: { total: 3, hits: 1 } },
  uncertain: 2,
  wronglyMoved: [movedCase],
  withHighConfidence: 3,
  hitsWithHighConfidence: 2,
  errors: [movedCase],
  ...m,
});

const tokenUsage = { input: 1000, cacheRead: 20000, cacheWrite: 1200, output: 800 };

describe("formatearReporte", () => {
  const text = formatReport(metrics(), tokenUsage, { model: "modelo-x", cost: 36.75, unlabeled: 0 });

  test("muestra el modelo, los movidos por error y cuáles son", () => {
    expect(text).toContain("modelo-x");
    expect(text).toContain("Movidos por error: 1");
    expect(text).toContain("Aprobá el presupuesto hoy");
  });

  test("muestra aciertos, precisión de lo movido y dudosos con porcentaje", () => {
    expect(text).toContain("2/5 (40%)");
    expect(text).toContain("2/3 (67%)");
    expect(text).toContain("2/5");
  });

  test("muestra tokens y costo", () => {
    expect(text).toContain("20000");
    expect(text).toContain("$36.75");
  });

  test("sin precios, lo dice", () => {
    const t = formatReport(metrics(), tokenUsage, { model: "m", cost: null, unlabeled: 0 });
    expect(t).toMatch(/sin precios/i);
  });

  test("avisa los fallidos en la API y los sin etiquetar", () => {
    const t = formatReport(metrics({ failed: 2 }), tokenUsage, {
      model: "m",
      cost: null,
      unlabeled: 4,
    });
    expect(t).toMatch(/2 .*fallaron/);
    expect(t).toMatch(/4 .*sin etiquetar/);
  });

  test("con cero mails evaluados no divide por cero", () => {
    const t = formatReport(
      metrics({ total: 0, hits: 0, uncertain: 0, withHighConfidence: 0, hitsWithHighConfidence: 0, wronglyMoved: [] }),
      tokenUsage,
      { model: "m", cost: null, unlabeled: 0 },
    );
    expect(t).not.toContain("NaN");
  });
});
