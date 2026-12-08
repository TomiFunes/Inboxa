import { expect, test } from "vitest";
import { leerArgumentos } from "./argumentos";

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
