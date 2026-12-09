import { describe, expect, test } from "vitest";
import { DEFAULT_FOLDERS, folderName, labelName, parseFolderKey } from "./folders";

describe("default folders", () => {
  test("there are 7 folders with unique keys, in the table's order", () => {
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

  test("only action_required and personal stay in the inbox", () => {
    expect(
      DEFAULT_FOLDERS.filter((c) => c.staysInInbox).map((c) => c.key),
    ).toEqual(["action_required", "personal"]);
  });

  test("all of them have a description for the AI", () => {
    for (const folder of DEFAULT_FOLDERS) {
      expect(folder.description.length).toBeGreaterThan(10);
    }
  });

  test("the name comes from the language", () => {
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

  test("also names the other cause: an older Inboxa wrote the key after the migration", () => {
    // If no migration is pending, "apply the pending migrations" alone leaves
    // the reader stuck: the row came from old code run against a migrated database.
    expect(() => parseFolderKey("requiere_accion")).toThrow(/if nothing is pending/);
    expect(() => parseFolderKey("requiere_accion")).toThrow(/older version of Inboxa/);
  });
});
