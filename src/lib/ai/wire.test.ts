import { describe, expect, it } from "vitest";
import { fromWireConfidence, fromWireFolderKey, toWireFolderKey } from "./wire";

// The 7 pairs from the spec: internal key ↔ the key Claude sees.
const PAIRS = [
  ["action_required", "requiere_accion"],
  ["to_reply", "por_responder"],
  ["fyi", "informativo"],
  ["admin", "administracion"],
  ["notifications", "notificaciones"],
  ["newsletters", "newsletters"],
  ["personal", "personal"],
] as const;

describe("Claude wire vocabulary", () => {
  it("translates every folder key to the wire and back", () => {
    for (const [key, wire] of PAIRS) {
      expect(toWireFolderKey(key)).toBe(wire);
      expect(fromWireFolderKey(wire)).toBe(key);
    }
  });

  it("passes unknown keys through", () => {
    expect(toWireFolderKey("invoices")).toBe("invoices");
    expect(fromWireFolderKey("inventada")).toBe("inventada");
  });

  it("translates confidence", () => {
    expect(fromWireConfidence("alta")).toBe("high");
    expect(fromWireConfidence("media")).toBe("medium");
    expect(fromWireConfidence("baja")).toBe("low");
  });
});
