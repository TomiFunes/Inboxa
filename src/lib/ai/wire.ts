import type { Confidence } from "./classifier";

/**
 * Claude's vocabulary. The prompt, the folder keys Claude chooses from and the
 * keys of its answer stay in Spanish: they are part of the prompt, and the
 * prompt only changes after an eval. The code works in English and translates
 * here, at the edge, so the request stays byte for byte the same.
 */

/** How Claude writes the confidence. */
export type WireConfidence = "alta" | "media" | "baja";

/** In this order: it is part of the JSON schema Claude receives. */
export const WIRE_CONFIDENCES = ["alta", "media", "baja"] as const satisfies readonly WireConfidence[];

// Only the keys that differ; newsletters and personal are the same in both.
const TO_WIRE = new Map<string, string>([
  ["action_required", "requiere_accion"],
  ["to_reply", "por_responder"],
  ["fyi", "informativo"],
  ["admin", "administracion"],
  ["notifications", "notificaciones"],
]);
const FROM_WIRE = new Map([...TO_WIRE].map(([key, wire]) => [wire, key]));

const CONFIDENCE: Record<WireConfidence, Confidence> = {
  alta: "high",
  media: "medium",
  baja: "low",
};

/** The key Claude sees for a folder. An unknown key passes through. */
export function toWireFolderKey(key: string): string {
  return TO_WIRE.get(key) ?? key;
}

/** The folder key for what Claude answered. An unknown key passes through. */
export function fromWireFolderKey(wire: string): string {
  return FROM_WIRE.get(wire) ?? wire;
}

export function fromWireConfidence(wire: WireConfidence): Confidence {
  return CONFIDENCE[wire];
}
