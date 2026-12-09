import { describe, expect, test } from "vitest";
import type { Classification } from "@/lib/ai/classifier";
import { applyPersonalSenders, addressOf, normalizeEmail } from "./rule";

describe("normalizarEmail", () => {
  test("pasa a minúsculas y saca los espacios", () => {
    expect(normalizeEmail(" Mili@Gmail.com ")).toBe("mili@gmail.com");
  });

  test("lo que no es un email da null", () => {
    expect(normalizeEmail("no-es-mail")).toBeNull();
    expect(normalizeEmail("")).toBeNull();
  });
});

describe("direccionDe", () => {
  test.each([
    ["Milagros <Mili@Gmail.com>", "mili@gmail.com"],
    ['"Niro, Milagros" <mili@gmail.com>', "mili@gmail.com"],
    ["mili@gmail.com", "mili@gmail.com"],
    ["  MILI@gmail.com  ", "mili@gmail.com"],
  ])("%s → %s", (from, expected) => {
    expect(addressOf(from)).toBe(expected);
  });

  test("sin una dirección válida da null", () => {
    expect(addressOf("Sistema")).toBeNull();
    expect(addressOf("Alguien <>")).toBeNull();
  });
});

describe("aplicarRemitentesPersonales", () => {
  const personalSenders = new Set(["mili@gmail.com"]);
  const from = "Milagros <mili@gmail.com>";
  const classification = (
    folder: string | null,
    confidence: Classification["confidence"],
  ): Classification => ({ folder, confidence, ask: "Revisar los CV", deadline: "viernes" });

  test("un remitente de la lista va a personal con confianza alta y conserva lo que pide", () => {
    expect(applyPersonalSenders(classification("fyi", "low"), from, personalSenders)).toEqual(
      { folder: "personal", confidence: "high", ask: "Revisar los CV", deadline: "viernes" },
    );
  });

  test("si la IA dijo action_required, gana la IA", () => {
    const original = classification("action_required", "medium");
    expect(applyPersonalSenders(original, from, personalSenders)).toEqual(original);
  });

  test("si la IA no pudo clasificar, igual va a personal", () => {
    expect(applyPersonalSenders(classification(null, "low"), from, personalSenders)).toMatchObject({
      folder: "personal",
      confidence: "high",
    });
  });

  test("un remitente fuera de la lista no cambia nada", () => {
    const original = classification("newsletters", "high");
    expect(applyPersonalSenders(original, "Promo <promo@tienda.com>", personalSenders)).toEqual(
      original,
    );
  });
});
