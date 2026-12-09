import { describe, expect, test } from "vitest";
import { CliArgsError, readCliArgs, readPrices, positiveNumber } from "./cli-args";

test("reads values with --key value and bare flags as true", () => {
  expect(readCliArgs(["--model", "x", "--replace"])).toEqual({
    model: "x",
    replace: true,
  });
});

test("a flag followed by another flag is true", () => {
  expect(readCliArgs(["--replace", "--count", "30"])).toEqual({
    replace: true,
    count: "30",
  });
});

test("ignores whatever does not start with --", () => {
  expect(readCliArgs(["suelto", "--email", "yo@x.com"])).toEqual({ email: "yo@x.com" });
});

test("keeps the dashes in the name", () => {
  expect(readCliArgs(["--input-price", "5"])).toEqual({ "input-price": "5" });
});

describe("positiveNumber", () => {
  test("uses the fallback when it was not passed", () => {
    expect(positiveNumber({}, "count", 50)).toBe(50);
  });

  test("reads a number", () => {
    expect(positiveNumber({ count: "30" }, "count", 50)).toBe(30);
  });

  test.each<[string | true]>([["abc"], ["0"], ["-3"], [true]])("rejects %s with a message that names the argument", (value) => {
    expect(() => positiveNumber({ count: value }, "count", 50)).toThrow(CliArgsError);
    expect(() => positiveNumber({ count: value }, "count", 50)).toThrow(/--count/);
  });
});

describe("readPrices", () => {
  test("no prices, null", () => {
    expect(readPrices({})).toBeNull();
  });

  test("with all three, returns them", () => {
    expect(
      readPrices({ "input-price": "4", "cache-read-price": "0.2", "output-price": "20" }),
    ).toEqual({ input: 4, cacheRead: 0.2, output: 20 });
  });

  test("with only some, an error that names all three", () => {
    expect(() => readPrices({ "input-price": "5", "output-price": "25" })).toThrow(
      /--cache-read-price/,
    );
  });

  test("with a price that is not a number, an error", () => {
    expect(() =>
      readPrices({ "input-price": "abc", "cache-read-price": "1", "output-price": "25" }),
    ).toThrow(
      /--input-price/,
    );
  });
});
