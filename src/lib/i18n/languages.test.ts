import { describe, expect, it } from "vitest";
import { elegirIdioma, idiomaValido, localeDeFechas } from "./languages";

describe("idiomaValido", () => {
  it("acepta los idiomas soportados", () => {
    expect(idiomaValido("en")).toBe("en");
    expect(idiomaValido("es")).toBe("es");
  });

  it("rechaza cualquier otro valor", () => {
    expect(idiomaValido("EN")).toBeNull();
    expect(idiomaValido("fr")).toBeNull();
    expect(idiomaValido(42)).toBeNull();
    expect(idiomaValido(undefined)).toBeNull();
  });
});

describe("elegirIdioma", () => {
  it("la cookie gana sobre el perfil", () => {
    expect(elegirIdioma("es", "en")).toBe("es");
  });

  it("sin cookie usa el perfil", () => {
    expect(elegirIdioma(undefined, "es")).toBe("es");
  });

  it("una cookie inválida se ignora", () => {
    expect(elegirIdioma("fr", "es")).toBe("es");
  });

  it("sin nada válido, inglés", () => {
    expect(elegirIdioma("", undefined)).toBe("en");
    expect(elegirIdioma(undefined, null)).toBe("en");
  });
});

describe("localeDeFechas", () => {
  it("usa formato estadounidense en inglés y argentino en español", () => {
    expect(localeDeFechas("en")).toBe("en-US");
    expect(localeDeFechas("es")).toBe("es-AR");
  });
});
