import { describe, expect, test } from "vitest";
import type { Clasificacion, Confianza } from "@/lib/ia/clasificador";
import type { ClaveCarpeta } from "@/lib/procesamiento/carpetas";
import { calcularMetricas, costoEnDolares, type ResultadoCaso } from "./metricas";

const resultado = (
  id: string,
  esperada: ClaveCarpeta,
  obtenida: string | null,
  confianza: Confianza = "alta",
  falla = false,
): ResultadoCaso => ({
  caso: {
    id,
    de: "Ana <ana@x.com>",
    asunto: `Asunto ${id}`,
    fecha: "2026-12-08T08:00:00.000Z",
    cuerpo: "Hola",
    carpetaEsperada: esperada,
  },
  obtenido: falla
    ? null
    : ({ carpeta: obtenida, confianza, quePide: "", plazo: null } satisfies Clasificacion),
});

describe("calcularMetricas", () => {
  const m = calcularMetricas([
    resultado("acierto", "requiere_accion", "requiere_accion"),
    resultado("movido", "requiere_accion", "informativo", "alta"),
    resultado("dudoso", "requiere_accion", "informativo", "media"),
    resultado("news", "newsletters", "newsletters"),
    resultado("sin", "notificaciones", null, "baja"),
    resultado("falla", "administracion", null, "baja", true),
  ]);

  test("cuenta totales, aciertos, dudosos y fallidos", () => {
    expect(m).toMatchObject({ total: 5, fallidos: 1, aciertos: 2, dudosos: 2 });
  });

  test("movido por error: pedía acción y salió con confianza alta a otra carpeta", () => {
    expect(m.movidosPorError.map((r) => r.caso.id)).toEqual(["movido"]);
  });

  test("precisión de lo que se movería: solo lo que de verdad sale de la bandeja", () => {
    // "acierto" va a requiere_accion, que se queda en la bandeja: no cuenta.
    // Cuentan "movido" (error) y "news" (acierto).
    expect(m).toMatchObject({ conConfianzaAlta: 2, aciertosConConfianzaAlta: 1 });
  });

  test("aciertos por carpeta esperada y lista de errores", () => {
    expect(m.porCarpeta.requiere_accion).toEqual({ total: 3, aciertos: 1 });
    expect(m.porCarpeta.newsletters).toEqual({ total: 1, aciertos: 1 });
    expect(m.errores.map((r) => r.caso.id)).toEqual(["movido", "dudoso", "sin"]);
  });
});

describe("calcularMetricas con mails personales", () => {
  const m = calcularMetricas([
    resultado("escondido", "personal", "newsletters", "alta"),
    resultado("urgente", "personal", "requiere_accion", "alta"),
    resultado("bien", "personal", "personal", "alta"),
  ]);

  test("un personal que saldría de la bandeja es un movido por error", () => {
    expect(m.movidosPorError.map((r) => r.caso.id)).toEqual(["escondido"]);
  });

  test("personal se queda en la bandeja: no cuenta en lo que se movería", () => {
    expect(m).toMatchObject({ conConfianzaAlta: 1, aciertosConConfianzaAlta: 0 });
  });
});

describe("costoEnDolares", () => {
  test("cada tipo de token con su precio; la caché escrita vale 1,25× la entrada", () => {
    // La caché leída tiene precio propio: cambia según el modelo.
    expect(
      costoEnDolares(
        { entrada: 1_000_000, cacheLeida: 1_000_000, cacheEscrita: 1_000_000, salida: 1_000_000 },
        { entrada: 4, cacheLeida: 0.2, salida: 20 },
      ),
    ).toBeCloseTo(4 + 0.2 + 5 + 20);
  });

  test("sin tokens, cero", () => {
    expect(
      costoEnDolares({ entrada: 0, cacheLeida: 0, cacheEscrita: 0, salida: 0 }, { entrada: 5, cacheLeida: 0.5, salida: 25 }),
    ).toBe(0);
  });
});
