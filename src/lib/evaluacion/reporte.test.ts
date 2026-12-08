import { describe, expect, test } from "vitest";
import type { Metricas, ResultadoCaso } from "./metricas";
import { formatearReporte } from "./reporte";

const movido: ResultadoCaso = {
  caso: {
    id: "m1",
    de: "Jefa <jefa@x.com>",
    asunto: "Aprobá el presupuesto hoy",
    fecha: "2026-12-08T08:00:00.000Z",
    cuerpo: "",
    carpetaEsperada: "requiere_accion",
  },
  obtenido: { carpeta: "informativo", confianza: "alta", quePide: "", plazo: null },
};

const metricas = (m: Partial<Metricas> = {}): Metricas => ({
  total: 5,
  fallidos: 0,
  aciertos: 2,
  porCarpeta: { requiere_accion: { total: 3, aciertos: 1 } },
  dudosos: 2,
  movidosPorError: [movido],
  conConfianzaAlta: 3,
  aciertosConConfianzaAlta: 2,
  errores: [movido],
  ...m,
});

const consumo = { entrada: 1000, cacheLeida: 20000, cacheEscrita: 1200, salida: 800 };

describe("formatearReporte", () => {
  const texto = formatearReporte(metricas(), consumo, { modelo: "modelo-x", costo: 36.75, sinEtiqueta: 0 });

  test("muestra el modelo, los movidos por error y cuáles son", () => {
    expect(texto).toContain("modelo-x");
    expect(texto).toContain("Movidos por error: 1");
    expect(texto).toContain("Aprobá el presupuesto hoy");
  });

  test("muestra aciertos, precisión de lo movido y dudosos con porcentaje", () => {
    expect(texto).toContain("2/5 (40%)");
    expect(texto).toContain("2/3 (67%)");
    expect(texto).toContain("2/5");
  });

  test("muestra tokens y costo", () => {
    expect(texto).toContain("20000");
    expect(texto).toContain("$36.75");
  });

  test("sin precios, lo dice", () => {
    const t = formatearReporte(metricas(), consumo, { modelo: "m", costo: null, sinEtiqueta: 0 });
    expect(t).toMatch(/sin precios/i);
  });

  test("avisa los fallidos en la API y los sin etiquetar", () => {
    const t = formatearReporte(metricas({ fallidos: 2 }), consumo, {
      modelo: "m",
      costo: null,
      sinEtiqueta: 4,
    });
    expect(t).toMatch(/2 .*fallaron/);
    expect(t).toMatch(/4 .*sin etiquetar/);
  });

  test("con cero mails evaluados no divide por cero", () => {
    const t = formatearReporte(
      metricas({ total: 0, aciertos: 0, dudosos: 0, conConfianzaAlta: 0, aciertosConConfianzaAlta: 0, movidosPorError: [] }),
      consumo,
      { modelo: "m", costo: null, sinEtiqueta: 0 },
    );
    expect(t).not.toContain("NaN");
  });
});
