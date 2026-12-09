import { z } from "zod";
import type { FolderKey } from "@/lib/processing/folders";
import type { SummaryContent, SummaryLine } from "./store";

/**
 * The exact shape of the JSON saved in `resumenes.contenido`. Its keys are
 * written as strings on purpose: renaming the code must not change what is
 * stored, the same way `@map` keeps the column names. Reading also validates,
 * so a row with any other shape fails loudly instead of rendering garbage.
 */

/** Folder keys as they are written inside the stored JSON. */
export const STORED_FOLDER_KEYS = [
  "requiere_accion",
  "por_responder",
  "informativo",
  "administracion",
  "notificaciones",
  "newsletters",
  "personal",
] as const satisfies readonly FolderKey[];

const storedLineSchema = z.object({
  "mailId": z.string(),
  "remitente": z.string(),
  "asunto": z.string(),
  "quePide": z.string(),
  "plazo": z.string().nullable(),
  "carpeta": z.enum(STORED_FOLDER_KEYS).nullable(),
  "enlace": z.string(),
});

const storedContentSchema = z.object({
  "requiereAccion": z.array(storedLineSchema),
  "porResponder": z.array(storedLineSchema),
  // partialRecord: a summary only counts the folders that got mail.
  "ordenados": z.partialRecord(z.enum(STORED_FOLDER_KEYS), z.number()),
  "dudosos": z.array(storedLineSchema),
});

export type StoredContent = z.infer<typeof storedContentSchema>;
type StoredLine = z.infer<typeof storedLineSchema>;

function fromStoredLine(l: StoredLine): SummaryLine {
  return {
    mailId: l["mailId"],
    sender: l["remitente"],
    subject: l["asunto"],
    ask: l["quePide"],
    deadline: l["plazo"],
    folder: l["carpeta"],
    link: l["enlace"],
  };
}

function toStoredLine(l: SummaryLine): StoredLine {
  return {
    "mailId": l.mailId,
    "remitente": l.sender,
    "asunto": l.subject,
    "quePide": l.ask,
    "plazo": l.deadline,
    "carpeta": l.folder,
    "enlace": l.link,
  };
}

/** Reads `resumenes.contenido`; throws if the row has any other shape. */
export function readStoredContent(json: unknown): SummaryContent {
  const parsed = storedContentSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`resumenes.contenido has an unknown shape: ${z.prettifyError(parsed.error)}`);
  }
  const v = parsed.data;
  return {
    actionRequired: v["requiereAccion"].map(fromStoredLine),
    toReply: v["porResponder"].map(fromStoredLine),
    sorted: { ...v["ordenados"] },
    uncertain: v["dudosos"].map(fromStoredLine),
  };
}

/** What `guardar` writes in `resumenes.contenido`. */
export function toStoredContent(content: SummaryContent): StoredContent {
  return {
    "requiereAccion": content.actionRequired.map(toStoredLine),
    "porResponder": content.toReply.map(toStoredLine),
    "ordenados": { ...content.sorted },
    "dudosos": content.uncertain.map(toStoredLine),
  };
}
