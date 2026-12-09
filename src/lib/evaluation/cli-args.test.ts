import { describe, expect, test } from "vitest";
import { CliArgsError, readCliArgs, readPrices, positiveNumber } from "./cli-args";

test("lee valores con --clave valor y flags sueltas como true", () => {
  expect(readCliArgs(["--model", "x", "--replace"])).toEqual({
    model: "x",
    replace: true,
  });
});

test("una flag seguida de otra flag es true", () => {
  expect(readCliArgs(["--replace", "--count", "30"])).toEqual({
    replace: true,
    count: "30",
  });
});

test("ignora lo que no empieza con --", () => {
  expect(readCliArgs(["suelto", "--email", "yo@x.com"])).toEqual({ email: "yo@x.com" });
});

test("mantiene los guiones del nombre", () => {
  expect(readCliArgs(["--input-price", "5"])).toEqual({ "input-price": "5" });
});

describe("numeroPositivo", () => {
  test("usa el valor por defecto si no se pasó", () => {
    expect(positiveNumber({}, "count", 50)).toBe(50);
  });

  test("lee un número", () => {
    expect(positiveNumber({ count: "30" }, "count", 50)).toBe(30);
  });

  test.each<[string | true]>([["abc"], ["0"], ["-3"], [true]])("rechaza %s con un mensaje que nombra el argumento", (value) => {
    expect(() => positiveNumber({ count: value }, "count", 50)).toThrow(CliArgsError);
    expect(() => positiveNumber({ count: value }, "count", 50)).toThrow(/--count/);
  });
});

describe("leerPrecios", () => {
  test("sin precios, null", () => {
    expect(readPrices({})).toBeNull();
  });

  test("con los tres, los devuelve", () => {
    expect(
      readPrices({ "input-price": "4", "cache-read-price": "0.2", "output-price": "20" }),
    ).toEqual({ input: 4, cacheRead: 0.2, output: 20 });
  });

  test("con algunos solamente, error que nombra los tres", () => {
    expect(() => readPrices({ "input-price": "5", "output-price": "25" })).toThrow(
      /--cache-read-price/,
    );
  });

  test("con un precio que no es número, error", () => {
    expect(() =>
      readPrices({ "input-price": "abc", "cache-read-price": "1", "output-price": "25" }),
    ).toThrow(
      /--input-price/,
    );
  });
});
