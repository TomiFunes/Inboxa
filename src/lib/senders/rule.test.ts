import { describe, expect, test } from "vitest";
import type { Classification } from "@/lib/ai/classifier";
import { applyPersonalSenders, addressOf, normalizeEmail } from "./rule";

describe("normalizeEmail", () => {
  test("lowercases and removes the spaces", () => {
    expect(normalizeEmail(" Mili@Gmail.com ")).toBe("mili@gmail.com");
  });

  test("whatever is not an email gives null", () => {
    expect(normalizeEmail("no-es-mail")).toBeNull();
    expect(normalizeEmail("")).toBeNull();
  });
});

describe("addressOf", () => {
  test.each([
    ["Milagros <Mili@Gmail.com>", "mili@gmail.com"],
    ['"Niro, Milagros" <mili@gmail.com>', "mili@gmail.com"],
    ["mili@gmail.com", "mili@gmail.com"],
    ["  MILI@gmail.com  ", "mili@gmail.com"],
  ])("%s → %s", (from, expected) => {
    expect(addressOf(from)).toBe(expected);
  });

  test("without a valid address gives null", () => {
    expect(addressOf("Sistema")).toBeNull();
    expect(addressOf("Alguien <>")).toBeNull();
  });
});

describe("applyPersonalSenders", () => {
  const personalSenders = new Set(["mili@gmail.com"]);
  const from = "Milagros <mili@gmail.com>";
  const classification = (
    folder: string | null,
    confidence: Classification["confidence"],
  ): Classification => ({ folder, confidence, ask: "Revisar los CV", deadline: "viernes" });

  test("a sender from the list goes to personal with high confidence and keeps what it asks", () => {
    expect(applyPersonalSenders(classification("fyi", "low"), from, personalSenders)).toEqual(
      { folder: "personal", confidence: "high", ask: "Revisar los CV", deadline: "viernes" },
    );
  });

  test("if the AI said action_required, the AI wins", () => {
    const original = classification("action_required", "medium");
    expect(applyPersonalSenders(original, from, personalSenders)).toEqual(original);
  });

  test("if the AI could not classify it, it still goes to personal", () => {
    expect(applyPersonalSenders(classification(null, "low"), from, personalSenders)).toMatchObject({
      folder: "personal",
      confidence: "high",
    });
  });

  test("a sender outside the list changes nothing", () => {
    const original = classification("newsletters", "high");
    expect(applyPersonalSenders(original, "Promo <promo@tienda.com>", personalSenders)).toEqual(
      original,
    );
  });
});
