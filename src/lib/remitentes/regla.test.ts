import { describe, expect, test } from "vitest";
import type { Clasificacion } from "@/lib/ia/clasificador";
import { aplicarRemitentesPersonales, direccionDe, normalizarEmail } from "./regla";

describe("normalizarEmail", () => {
  test("pasa a minúsculas y saca los espacios", () => {
    expect(normalizarEmail(" Mili@Gmail.com ")).toBe("mili@gmail.com");
  });

  test("lo que no es un email da null", () => {
    expect(normalizarEmail("no-es-mail")).toBeNull();
    expect(normalizarEmail("")).toBeNull();
  });
});

describe("direccionDe", () => {
  test.each([
    ["Milagros <Mili@Gmail.com>", "mili@gmail.com"],
    ['"Niro, Milagros" <mili@gmail.com>', "mili@gmail.com"],
    ["mili@gmail.com", "mili@gmail.com"],
    ["  MILI@gmail.com  ", "mili@gmail.com"],
  ])("%s → %s", (de, esperada) => {
    expect(direccionDe(de)).toBe(esperada);
  });

  test("sin una dirección válida da null", () => {
    expect(direccionDe("Sistema")).toBeNull();
    expect(direccionDe("Alguien <>")).toBeNull();
  });
});

describe("aplicarRemitentesPersonales", () => {
  const personales = new Set(["mili@gmail.com"]);
  const de = "Milagros <mili@gmail.com>";
  const clasificacion = (
    carpeta: string | null,
    confianza: Clasificacion["confianza"],
  ): Clasificacion => ({ carpeta, confianza, quePide: "Revisar los CV", plazo: "viernes" });

  test("un remitente de la lista va a personal con confianza alta y conserva lo que pide", () => {
    expect(aplicarRemitentesPersonales(clasificacion("informativo", "baja"), de, personales)).toEqual(
      { carpeta: "personal", confianza: "alta", quePide: "Revisar los CV", plazo: "viernes" },
    );
  });

  test("si la IA dijo requiere_accion, gana la IA", () => {
    const original = clasificacion("requiere_accion", "media");
    expect(aplicarRemitentesPersonales(original, de, personales)).toEqual(original);
  });

  test("si la IA no pudo clasificar, igual va a personal", () => {
    expect(aplicarRemitentesPersonales(clasificacion(null, "baja"), de, personales)).toMatchObject({
      carpeta: "personal",
      confianza: "alta",
    });
  });

  test("un remitente fuera de la lista no cambia nada", () => {
    const original = clasificacion("newsletters", "alta");
    expect(aplicarRemitentesPersonales(original, "Promo <promo@tienda.com>", personales)).toEqual(
      original,
    );
  });
});
