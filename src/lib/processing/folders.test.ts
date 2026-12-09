import { describe, expect, test } from "vitest";
import { DEFAULT_FOLDERS, folderName, labelName } from "./folders";

describe("carpetas por defecto", () => {
  test("hay 7 carpetas con claves únicas, en el orden de la tabla", () => {
    expect(DEFAULT_FOLDERS.map((c) => c.key)).toEqual([
      "requiere_accion",
      "por_responder",
      "informativo",
      "administracion",
      "notificaciones",
      "newsletters",
      "personal",
    ]);
    expect(DEFAULT_FOLDERS.map((c) => c.position)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  test("solo requiere_accion y personal quedan en la bandeja de entrada", () => {
    expect(
      DEFAULT_FOLDERS.filter((c) => c.staysInInbox).map((c) => c.key),
    ).toEqual(["requiere_accion", "personal"]);
  });

  test("todas tienen una descripción para la IA", () => {
    for (const folder of DEFAULT_FOLDERS) {
      expect(folder.description.length).toBeGreaterThan(10);
    }
  });

  test("el nombre sale del idioma", () => {
    expect(folderName("requiere_accion", "en")).toBe("Action required");
    expect(folderName("requiere_accion", "es")).toBe("Requiere acción");
    expect(labelName("informativo", "es")).toBe("Inboxa/Informativo");
    expect(labelName("informativo", "en")).toBe("Inboxa/FYI");
    expect(labelName("personal", "es")).toBe("Inboxa/Personal");
    expect(folderName("personal", "en")).toBe("Personal");
  });
});
