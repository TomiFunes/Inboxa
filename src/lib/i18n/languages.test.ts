import { describe, expect, it } from "vitest";
import { LANGUAGE_COOKIE, pickLanguage, parseLanguage, dateLocale } from "./languages";

describe("parseLanguage", () => {
  it("accepts the supported languages", () => {
    expect(parseLanguage("en")).toBe("en");
    expect(parseLanguage("es")).toBe("es");
  });

  it("rejects any other value", () => {
    expect(parseLanguage("EN")).toBeNull();
    expect(parseLanguage("fr")).toBeNull();
    expect(parseLanguage(42)).toBeNull();
    expect(parseLanguage(undefined)).toBeNull();
  });
});

describe("pickLanguage", () => {
  it("the cookie wins over the profile", () => {
    expect(pickLanguage("es", "en")).toBe("es");
  });

  it("without a cookie it uses the profile", () => {
    expect(pickLanguage(undefined, "es")).toBe("es");
  });

  it("an invalid cookie is ignored", () => {
    expect(pickLanguage("fr", "es")).toBe("es");
  });

  it("with nothing valid, English", () => {
    expect(pickLanguage("", undefined)).toBe("en");
    expect(pickLanguage(undefined, null)).toBe("en");
  });
});

describe("dateLocale", () => {
  it("uses US format in English and Argentine format in Spanish", () => {
    expect(dateLocale("en")).toBe("en-US");
    expect(dateLocale("es")).toBe("es-AR");
  });
});

describe("LANGUAGE_COOKIE", () => {
  it("is named in English", () => {
    expect(LANGUAGE_COOKIE).toBe("inboxa-language");
  });
});
