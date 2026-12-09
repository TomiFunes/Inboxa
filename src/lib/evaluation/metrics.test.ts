import { describe, expect, test } from "vitest";
import type { Classification, Confidence } from "@/lib/ai/classifier";
import type { FolderKey } from "@/lib/processing/folders";
import { computeMetrics, costInDollars, type CaseResult } from "./metrics";

const result = (
  id: string,
  expected: FolderKey,
  got: string | null,
  confidence: Confidence = "alta",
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

describe("calcularMetricas", () => {
  const m = computeMetrics([
    result("acierto", "requiere_accion", "requiere_accion"),
    result("movido", "requiere_accion", "informativo", "alta"),
    result("dudoso", "requiere_accion", "informativo", "media"),
    result("news", "newsletters", "newsletters"),
    result("sin", "notificaciones", null, "baja"),
    result("falla", "administracion", null, "baja", true),
  ]);

  test("cuenta totales, aciertos, dudosos y fallidos", () => {
    expect(m).toMatchObject({ total: 5, failed: 1, hits: 2, uncertain: 2 });
  });

  test("movido por error: pedía acción y salió con confianza alta a otra carpeta", () => {
    expect(m.wronglyMoved.map((r) => r.evalCase.id)).toEqual(["movido"]);
  });

  test("precisión de lo que se movería: solo lo que de verdad sale de la bandeja", () => {
    // "acierto" va a requiere_accion, que se queda en la bandeja: no cuenta.
    // Cuentan "movido" (error) y "news" (acierto).
    expect(m).toMatchObject({ withHighConfidence: 2, hitsWithHighConfidence: 1 });
  });

  test("aciertos por carpeta esperada y lista de errores", () => {
    expect(m.byFolder.requiere_accion).toEqual({ total: 3, hits: 1 });
    expect(m.byFolder.newsletters).toEqual({ total: 1, hits: 1 });
    expect(m.errors.map((r) => r.evalCase.id)).toEqual(["movido", "dudoso", "sin"]);
  });
});

describe("calcularMetricas con mails personales", () => {
  const m = computeMetrics([
    result("escondido", "personal", "newsletters", "alta"),
    result("urgente", "personal", "requiere_accion", "alta"),
    result("bien", "personal", "personal", "alta"),
  ]);

  test("un personal que saldría de la bandeja es un movido por error", () => {
    expect(m.wronglyMoved.map((r) => r.evalCase.id)).toEqual(["escondido"]);
  });

  test("personal se queda en la bandeja: no cuenta en lo que se movería", () => {
    expect(m).toMatchObject({ withHighConfidence: 1, hitsWithHighConfidence: 0 });
  });
});

describe("costoEnDolares", () => {
  test("cada tipo de token con su precio; la caché escrita vale 1,25× la entrada", () => {
    // La caché leída tiene precio propio: cambia según el modelo.
    expect(
      costInDollars(
        { input: 1_000_000, cacheRead: 1_000_000, cacheWrite: 1_000_000, output: 1_000_000 },
        { input: 4, cacheRead: 0.2, output: 20 },
      ),
    ).toBeCloseTo(4 + 0.2 + 5 + 20);
  });

  test("sin tokens, cero", () => {
    expect(
      costInDollars({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }, { input: 5, cacheRead: 0.5, output: 25 }),
    ).toBe(0);
  });
});
