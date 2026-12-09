import { expect, test } from "vitest";
import type { Classification } from "@/lib/ai/classifier";
import type { LabeledCase } from "./eval-file";
import { EvaluationAbortedError, evaluateCases } from "./evaluate";

const evalCase = (id: string): LabeledCase => ({
  id,
  from: "Ana <ana@x.com>",
  subject: id,
  date: "2026-12-08T08:00:00.000Z",
  body: "Hola",
  expectedFolder: "newsletters",
});
const ok: Classification = { folder: "newsletters", confidence: "alta", ask: "", deadline: null };

test("clasifica el primero solo y después el resto, en orden", async () => {
  const order: string[] = [];
  const results = await evaluateCases([evalCase("a"), evalCase("b"), evalCase("c")], async (c) => {
    order.push(c.id);
    return ok;
  });

  expect(order[0]).toBe("a");
  expect(results.map((r) => [r.evalCase.id, r.got])).toEqual([
    ["a", ok],
    ["b", ok],
    ["c", ok],
  ]);
});

test("un mail que falla después del primero queda como fallido y no corta", async () => {
  const results = await evaluateCases([evalCase("a"), evalCase("b")], async (c) => {
    if (c.id === "b") throw new Error("529");
    return ok;
  });
  expect(results.map((r) => r.got)).toEqual([ok, null]);
});

test("si falla el primero, corta: seguramente es el modelo o la clave", async () => {
  let calls = 0;
  const evaluate = evaluateCases([evalCase("a"), evalCase("b"), evalCase("c")], async () => {
    calls++;
    throw new Error("404 model not found");
  });

  await expect(evaluate).rejects.toBeInstanceOf(EvaluationAbortedError);
  await expect(evaluate).rejects.toThrow(/404 model not found/);
  expect(calls).toBe(1);
});
