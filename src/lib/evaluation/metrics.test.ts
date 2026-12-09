import { describe, expect, test } from "vitest";
import type { Classification, Confidence } from "@/lib/ai/classifier";
import type { FolderKey } from "@/lib/processing/folders";
import { computeMetrics, costInDollars, type CaseResult } from "./metrics";

const result = (
  id: string,
  expected: FolderKey,
  got: string | null,
  confidence: Confidence = "high",
  failure = false,
): CaseResult => ({
  evalCase: {
    id,
    from: "Ana <ana@x.com>",
    subject: `Asunto ${id}`,
    date: "2026-12-08T08:00:00.000Z",
    body: "Hola",
    expectedFolder: expected,
  },
  got: failure
    ? null
    : ({ folder: got, confidence, ask: "", deadline: null } satisfies Classification),
});

describe("computeMetrics", () => {
  const m = computeMetrics([
    result("acierto", "action_required", "action_required"),
    result("movido", "action_required", "fyi", "high"),
    result("dudoso", "action_required", "fyi", "medium"),
    result("news", "newsletters", "newsletters"),
    result("sin", "notifications", null, "low"),
    result("falla", "admin", null, "low", true),
  ]);

  test("counts totals, hits, uncertain and failed", () => {
    expect(m).toMatchObject({ total: 5, failed: 1, hits: 2, uncertain: 2 });
  });

  test("wrongly moved: it asked for action and left with high confidence to another folder", () => {
    expect(m.wronglyMoved.map((r) => r.evalCase.id)).toEqual(["movido"]);
  });

  test("precision of what would be moved: only what really leaves the inbox", () => {
    // "acierto" goes to action_required, which stays in the inbox: it does not count.
    // "movido" (wrong) and "news" (hit) count.
    expect(m).toMatchObject({ withHighConfidence: 2, hitsWithHighConfidence: 1 });
  });

  test("hits per expected folder and list of errors", () => {
    expect(m.byFolder.action_required).toEqual({ total: 3, hits: 1 });
    expect(m.byFolder.newsletters).toEqual({ total: 1, hits: 1 });
    expect(m.errors.map((r) => r.evalCase.id)).toEqual(["movido", "dudoso", "sin"]);
  });
});

describe("computeMetrics with personal emails", () => {
  const m = computeMetrics([
    result("escondido", "personal", "newsletters", "high"),
    result("urgente", "personal", "action_required", "high"),
    result("bien", "personal", "personal", "high"),
  ]);

  test("a personal email that would leave the inbox is wrongly moved", () => {
    expect(m.wronglyMoved.map((r) => r.evalCase.id)).toEqual(["escondido"]);
  });

  test("personal stays in the inbox: it does not count in what would be moved", () => {
    expect(m).toMatchObject({ withHighConfidence: 1, hitsWithHighConfidence: 0 });
  });
});

describe("costInDollars", () => {
  test("each token type with its price; cache writes cost 1.25× the input", () => {
    // Cache reads have their own price: it depends on the model.
    expect(
      costInDollars(
        { input: 1_000_000, cacheRead: 1_000_000, cacheWrite: 1_000_000, output: 1_000_000 },
        { input: 4, cacheRead: 0.2, output: 20 },
      ),
    ).toBeCloseTo(4 + 0.2 + 5 + 20);
  });

  test("no tokens, zero", () => {
    expect(
      costInDollars({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }, { input: 5, cacheRead: 0.5, output: 25 }),
    ).toBe(0);
  });
});
