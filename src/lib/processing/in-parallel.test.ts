import { describe, expect, test } from "vitest";
import { inParallel } from "./in-parallel";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("inParallel", () => {
  test("never runs more than 'limit' at a time", async () => {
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

  test("returns the results in order, rejections included", async () => {
    const results = await inParallel([30, 10, 20], 3, async (ms) => {
      await wait(ms);
      if (ms === 10) throw new Error("10 failed");
      return ms * 2;
    });
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(results[0]).toEqual({ status: "fulfilled", value: 60 });
    expect(results[2]).toEqual({ status: "fulfilled", value: 40 });
  });

  test("with no items returns an empty list", async () => {
    expect(await inParallel([], 5, async () => 1)).toEqual([]);
  });
});
