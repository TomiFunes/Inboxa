import { describe, expect, test } from "vitest";
import { DEFAULT_FOLDERS, folderName, labelName, parseFolderKey } from "./folders";

describe("carpetas por defecto", () => {
  test("hay 7 carpetas con claves únicas, en el orden de la tabla", () => {
    expect(DEFAULT_FOLDERS.map((c) => c.key)).toEqual([
      "action_required",
      "to_reply",
      "fyi",
      "admin",
      "notifications",
      "newsletters",
      "personal",
    ]);
    expect(DEFAULT_FOLDERS.map((c) => c.position)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  test("solo requiere_accion y personal quedan en la bandeja de entrada", () => {
    expect(
      DEFAULT_FOLDERS.filter((c) => c.staysInInbox).map((c) => c.key),
    ).toEqual(["action_required", "personal"]);
  });

  test("todas tienen una descripción para la IA", () => {
    for (const folder of DEFAULT_FOLDERS) {
      expect(folder.description.length).toBeGreaterThan(10);
    }
  });

  test("el nombre sale del idioma", () => {
    expect(folderName("action_required", "en")).toBe("Action required");
    expect(folderName("action_required", "es")).toBe("Requiere acción");
    expect(labelName("fyi", "es")).toBe("Inboxa/Informativo");
    expect(labelName("fyi", "en")).toBe("Inboxa/FYI");
    expect(labelName("personal", "es")).toBe("Inboxa/Personal");
    expect(folderName("personal", "en")).toBe("Personal");
  });
});

describe("parseFolderKey", () => {
  test("accepts the 7 keys", () => {
    for (const folder of DEFAULT_FOLDERS) expect(parseFolderKey(folder.key)).toBe(folder.key);
  });

  test("rejects a key from before the rename and says how to migrate", () => {
    expect(() => parseFolderKey("requiere_accion")).toThrow(/requiere_accion/);
    expect(() => parseFolderKey("requiere_accion")).toThrow(/npx prisma migrate deploy/);
  });
});
