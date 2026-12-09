import { expect, test } from "vitest";
import type { Clasificacion } from "@/lib/ai/classifier";
import type { CasoEtiquetado } from "./eval-file";
import { ErrorEvaluacionCortada, evaluarCasos } from "./evaluate";

const caso = (id: string): CasoEtiquetado => ({
  id,
  de: "Ana <ana@x.com>",
  asunto: id,
  fecha: "2026-12-08T08:00:00.000Z",
  cuerpo: "Hola",
  carpetaEsperada: "newsletters",
});
const ok: Clasificacion = { carpeta: "newsletters", confianza: "alta", quePide: "", plazo: null };

test("clasifica el primero solo y después el resto, en orden", async () => {
  const orden: string[] = [];
  const resultados = await evaluarCasos([caso("a"), caso("b"), caso("c")], async (c) => {
    orden.push(c.id);
    return ok;
  });

  expect(orden[0]).toBe("a");
  expect(resultados.map((r) => [r.caso.id, r.obtenido])).toEqual([
    ["a", ok],
    ["b", ok],
    ["c", ok],
  ]);
});

test("un mail que falla después del primero queda como fallido y no corta", async () => {
  const resultados = await evaluarCasos([caso("a"), caso("b")], async (c) => {
    if (c.id === "b") throw new Error("529");
    return ok;
  });
  expect(resultados.map((r) => r.obtenido)).toEqual([ok, null]);
});

test("si falla el primero, corta: seguramente es el modelo o la clave", async () => {
  let llamadas = 0;
  const evaluar = evaluarCasos([caso("a"), caso("b"), caso("c")], async () => {
    llamadas++;
    throw new Error("404 model not found");
  });

  await expect(evaluar).rejects.toBeInstanceOf(ErrorEvaluacionCortada);
  await expect(evaluar).rejects.toThrow(/404 model not found/);
  expect(llamadas).toBe(1);
});
