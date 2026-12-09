import { z } from "zod";
import { FOLDER_KEYS, type FolderKey } from "@/lib/processing/folders";
import type { SummaryContent, SummaryLine } from "./store";

/**
 * The JSON saved in `resumenes.contenido`, in its two shapes:
 * - v2 (since the English rename): the `SummaryContent` as it is.
 * - v1 (before): Spanish keys and Spanish folder keys. Old rows keep it.
 * The keys are written as strings on purpose: renaming the code must not
 * change what can be read. Reading also validates, so a row with any other
 * shape fails loudly instead of rendering garbage.
 */

const lineSchema = z.object({
  "mailId": z.string(),
  "sender": z.string(),
  "subject": z.string(),
  "ask": z.string(),
  "deadline": z.string().nullable(),
  "folder": z.enum(FOLDER_KEYS).nullable(),
  "link": z.string(),
});

const contentSchema = z.object({
  "actionRequired": z.array(lineSchema),
  "toReply": z.array(lineSchema),
  // partialRecord: a summary only counts the folders that got mail.
  "sorted": z.partialRecord(z.enum(FOLDER_KEYS), z.number()),
  "uncertain": z.array(lineSchema),
});

/** What `save` writes: the v2 shape. */
export type StoredContent = z.infer<typeof contentSchema>;

/** The folder keys a v1 summary was written with. */
const LEGACY_FOLDER_KEYS = {
  "requiere_accion": "action_required",
  "por_responder": "to_reply",
  "informativo": "fyi",
  "administracion": "admin",
  "notificaciones": "notifications",
  "newsletters": "newsletters",
  "personal": "personal",
} as const satisfies Record<string, FolderKey>;

const legacyKeys = Object.keys(LEGACY_FOLDER_KEYS) as [keyof typeof LEGACY_FOLDER_KEYS, ...(keyof typeof LEGACY_FOLDER_KEYS)[]];

const legacyLineSchema = z.object({
  "mailId": z.string(),
  "remitente": z.string(),
  "asunto": z.string(),
  "quePide": z.string(),
  "plazo": z.string().nullable(),
  "carpeta": z.enum(legacyKeys).nullable(),
  "enlace": z.string(),
});

const legacyContentSchema = z.object({
  "requiereAccion": z.array(legacyLineSchema),
  "porResponder": z.array(legacyLineSchema),
  "ordenados": z.partialRecord(z.enum(legacyKeys), z.number()),
  "dudosos": z.array(legacyLineSchema),
});

function fromLegacyLine(l: z.infer<typeof legacyLineSchema>): SummaryLine {
  return {
    mailId: l["mailId"],
    sender: l["remitente"],
    subject: l["asunto"],
    ask: l["quePide"],
    deadline: l["plazo"],
    folder: l["carpeta"] === null ? null : LEGACY_FOLDER_KEYS[l["carpeta"]],
    link: l["enlace"],
  };
}

function fromLegacy(v: z.infer<typeof legacyContentSchema>): SummaryContent {
  const sorted: SummaryContent["sorted"] = {};
  for (const [key, count] of Object.entries(v["ordenados"])) {
    sorted[LEGACY_FOLDER_KEYS[key as keyof typeof LEGACY_FOLDER_KEYS]] = count;
  }
  return {
    actionRequired: v["requiereAccion"].map(fromLegacyLine),
    toReply: v["porResponder"].map(fromLegacyLine),
    sorted,
    uncertain: v["dudosos"].map(fromLegacyLine),
  };
}

function fromLine(l: z.infer<typeof lineSchema>): SummaryLine {
  return {
    mailId: l["mailId"],
    sender: l["sender"],
    subject: l["subject"],
    ask: l["ask"],
    deadline: l["deadline"],
    folder: l["folder"],
    link: l["link"],
  };
}

/** Reads `resumenes.contenido` in either shape; throws if the row has any other. */
export function readStoredContent(json: unknown): SummaryContent {
  const isLegacy = typeof json === "object" && json !== null && "requiereAccion" in json;
  if (isLegacy) {
    const parsed = legacyContentSchema.safeParse(json);
    if (!parsed.success) throw unknownShape(parsed.error);
    return fromLegacy(parsed.data);
  }
  const parsed = contentSchema.safeParse(json);
  if (!parsed.success) throw unknownShape(parsed.error);
  const v = parsed.data;
  return {
    actionRequired: v["actionRequired"].map(fromLine),
    toReply: v["toReply"].map(fromLine),
    sorted: { ...v["sorted"] },
    uncertain: v["uncertain"].map(fromLine),
  };
}

function unknownShape(error: z.ZodError): Error {
  return new Error(`resumenes.contenido has an unknown shape: ${z.prettifyError(error)}`);
}
