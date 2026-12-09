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
    expectedFolder: "action_required",
  },
  got: { folder: "fyi", confidence: "high", ask: "", deadline: null },
};

const metrics = (m: Partial<Metrics> = {}): Metrics => ({
  total: 5,
  failed: 0,
  hits: 2,
  byFolder: { action_required: { total: 3, hits: 1 } },
  uncertain: 2,
  wronglyMoved: [movedCase],
  withHighConfidence: 3,
  hitsWithHighConfidence: 2,
  errors: [movedCase],
  ...m,
});

const tokenUsage = { input: 1000, cacheRead: 20000, cacheWrite: 1200, output: 800 };

describe("formatReport", () => {
  const text = formatReport(metrics(), tokenUsage, { model: "modelo-x", cost: 36.75, unlabeled: 0 });

  test("shows the model, the wrongly moved ones and which they are", () => {
    expect(text).toContain("modelo-x");
    expect(text).toContain("Wrongly moved: 1");
    expect(text).toContain("Aprobá el presupuesto hoy");
  });

  test("shows hits, precision of what was moved and uncertain ones with percentage", () => {
    expect(text).toContain("2/5 (40%)");
    expect(text).toContain("2/3 (67%)");
    expect(text).toContain("2/5");
  });

  test("shows tokens and cost", () => {
    expect(text).toContain("20000");
    expect(text).toContain("$36.75");
  });

  test("without prices, says so", () => {
    const t = formatReport(metrics(), tokenUsage, { model: "m", cost: null, unlabeled: 0 });
    expect(t).toMatch(/no prices/i);
  });

  test("warns about API failures and unlabeled ones", () => {
    const t = formatReport(metrics({ failed: 2 }), tokenUsage, {
      model: "m",
      cost: null,
      unlabeled: 4,
    });
    expect(t).toMatch(/2 .*failed/);
    expect(t).toMatch(/4 .*unlabeled/);
  });

  test("with zero evaluated emails it does not divide by zero", () => {
    const t = formatReport(
      metrics({ total: 0, hits: 0, uncertain: 0, withHighConfidence: 0, hitsWithHighConfidence: 0, wronglyMoved: [] }),
      tokenUsage,
      { model: "m", cost: null, unlabeled: 0 },
    );
    expect(t).not.toContain("NaN");
  });
});
