import { describe, expect, test } from "vitest";
import { ErrorArgumentos, leerArgumentos, leerPrecios, numeroPositivo } from "./argumentos";

test("lee valores con --clave valor y flags sueltas como true", () => {
  expect(leerArgumentos(["--modelo", "x", "--reemplazar"])).toEqual({
    modelo: "x",
    reemplazar: true,
  });
});

test("una flag seguida de otra flag es true", () => {
  expect(leerArgumentos(["--reemplazar", "--cantidad", "30"])).toEqual({
    reemplazar: true,
    cantidad: "30",
  });
});

test("ignora lo que no empieza con --", () => {
  expect(leerArgumentos(["suelto", "--email", "yo@x.com"])).toEqual({ email: "yo@x.com" });
});

test("mantiene los guiones del nombre", () => {
  expect(leerArgumentos(["--precio-entrada", "5"])).toEqual({ "precio-entrada": "5" });
});

describe("numeroPositivo", () => {
  test("usa el valor por defecto si no se pasó", () => {
    expect(numeroPositivo({}, "cantidad", 50)).toBe(50);
  });

  test("lee un número", () => {
    expect(numeroPositivo({ cantidad: "30" }, "cantidad", 50)).toBe(30);
  });

  test.each<[string | true]>([["abc"], ["0"], ["-3"], [true]])("rechaza %s con un mensaje que nombra el argumento", (valor) => {
    expect(() => numeroPositivo({ cantidad: valor }, "cantidad", 50)).toThrow(ErrorArgumentos);
    expect(() => numeroPositivo({ cantidad: valor }, "cantidad", 50)).toThrow(/--cantidad/);
  });
});

describe("leerPrecios", () => {
  test("sin precios, null", () => {
    expect(leerPrecios({})).toBeNull();
  });

  test("con los dos, los devuelve", () => {
    expect(leerPrecios({ "precio-entrada": "5", "precio-salida": "25" })).toEqual({
      entrada: 5,
      salida: 25,
    });
  });

  test("con uno solo, error", () => {
    expect(() => leerPrecios({ "precio-entrada": "5" })).toThrow(ErrorArgumentos);
  });

  test("con un precio que no es número, error", () => {
    expect(() => leerPrecios({ "precio-entrada": "abc", "precio-salida": "25" })).toThrow(
      /--precio-entrada/,
    );
  });
});
