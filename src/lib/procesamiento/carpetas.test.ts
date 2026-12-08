import { describe, expect, test } from "vitest";
import { CARPETAS_POR_DEFECTO, nombreDeCarpeta, nombreDeEtiqueta } from "./carpetas";

describe("carpetas por defecto", () => {
  test("hay 7 carpetas con claves únicas, en el orden de la tabla", () => {
    expect(CARPETAS_POR_DEFECTO.map((c) => c.clave)).toEqual([
      "requiere_accion",
      "por_responder",
      "informativo",
      "administracion",
      "notificaciones",
      "newsletters",
      "personal",
    ]);
    expect(CARPETAS_POR_DEFECTO.map((c) => c.orden)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  test("solo requiere_accion y personal quedan en la bandeja de entrada", () => {
    expect(
      CARPETAS_POR_DEFECTO.filter((c) => c.quedaEnBandeja).map((c) => c.clave),
    ).toEqual(["requiere_accion", "personal"]);
  });

  test("todas tienen una descripción para la IA", () => {
    for (const carpeta of CARPETAS_POR_DEFECTO) {
      expect(carpeta.descripcion.length).toBeGreaterThan(10);
    }
  });

  test("el nombre sale del idioma", () => {
    expect(nombreDeCarpeta("requiere_accion", "en")).toBe("Action required");
    expect(nombreDeCarpeta("requiere_accion", "es")).toBe("Requiere acción");
    expect(nombreDeEtiqueta("informativo", "es")).toBe("Inboxa/Informativo");
    expect(nombreDeEtiqueta("informativo", "en")).toBe("Inboxa/FYI");
    expect(nombreDeEtiqueta("personal", "es")).toBe("Inboxa/Personal");
    expect(nombreDeCarpeta("personal", "en")).toBe("Personal");
  });
});
