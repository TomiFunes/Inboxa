import { describe, expect, it } from "vitest";
import { LANGUAGE_COOKIE, pickLanguage, parseLanguage, dateLocale } from "./languages";

describe("idiomaValido", () => {
  it("acepta los idiomas soportados", () => {
    expect(parseLanguage("en")).toBe("en");
    expect(parseLanguage("es")).toBe("es");
  });

  it("rechaza cualquier otro valor", () => {
    expect(parseLanguage("EN")).toBeNull();
    expect(parseLanguage("fr")).toBeNull();
    expect(parseLanguage(42)).toBeNull();
    expect(parseLanguage(undefined)).toBeNull();
  });
});

describe("elegirIdioma", () => {
  it("la cookie gana sobre el perfil", () => {
    expect(pickLanguage("es", "en")).toBe("es");
  });

  it("sin cookie usa el perfil", () => {
    expect(pickLanguage(undefined, "es")).toBe("es");
  });

  it("una cookie inválida se ignora", () => {
    expect(pickLanguage("fr", "es")).toBe("es");
  });

  it("sin nada válido, inglés", () => {
    expect(pickLanguage("", undefined)).toBe("en");
    expect(pickLanguage(undefined, null)).toBe("en");
  });
});

describe("localeDeFechas", () => {
  it("usa formato estadounidense en inglés y argentino en español", () => {
    expect(dateLocale("en")).toBe("en-US");
    expect(dateLocale("es")).toBe("es-AR");
  });
});

describe("LANGUAGE_COOKIE", () => {
  it("is named in English", () => {
    expect(LANGUAGE_COOKIE).toBe("inboxa-language");
  });
});
