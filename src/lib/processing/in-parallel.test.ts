import { describe, expect, test } from "vitest";
import { enParalelo } from "./in-parallel";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("enParalelo", () => {
  test("nunca corre más de 'limite' a la vez", async () => {
    let activas = 0;
    let maximo = 0;
    await enParalelo([1, 2, 3, 4, 5, 6], 2, async (n) => {
      activas++;
      maximo = Math.max(maximo, activas);
      await esperar(5 * (n % 3));
      activas--;
      return n;
    });
    expect(maximo).toBe(2);
  });

  test("devuelve los resultados en orden, con los rechazos incluidos", async () => {
    const resultados = await enParalelo([30, 10, 20], 3, async (ms) => {
      await esperar(ms);
      if (ms === 10) throw new Error("falló el 10");
      return ms * 2;
    });
    expect(resultados.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(resultados[0]).toEqual({ status: "fulfilled", value: 60 });
    expect(resultados[2]).toEqual({ status: "fulfilled", value: 40 });
  });

  test("sin ítems devuelve una lista vacía", async () => {
    expect(await enParalelo([], 5, async () => 1)).toEqual([]);
  });
});
