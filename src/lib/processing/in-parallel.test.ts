import { describe, expect, test } from "vitest";
import { inParallel } from "./in-parallel";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("enParalelo", () => {
  test("nunca corre más de 'limite' a la vez", async () => {
    let running = 0;
    let peak = 0;
    await inParallel([1, 2, 3, 4, 5, 6], 2, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await wait(5 * (n % 3));
      running--;
      return n;
    });
    expect(peak).toBe(2);
  });

  test("devuelve los resultados en orden, con los rechazos incluidos", async () => {
    const results = await inParallel([30, 10, 20], 3, async (ms) => {
      await wait(ms);
      if (ms === 10) throw new Error("falló el 10");
      return ms * 2;
    });
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(results[0]).toEqual({ status: "fulfilled", value: 60 });
    expect(results[2]).toEqual({ status: "fulfilled", value: 40 });
  });

  test("sin ítems devuelve una lista vacía", async () => {
    expect(await inParallel([], 5, async () => 1)).toEqual([]);
  });
});
