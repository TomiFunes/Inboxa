import { z } from "zod";
import type { Mail } from "@/lib/mail/types";
import { prepareMail } from "@/lib/ai/prepare-mail";
import { DEFAULT_FOLDERS, type FolderKey } from "@/lib/processing/folders";

/** Un mail tal como lo ve la IA, más la carpeta que el usuario dice que corresponde. */
export type EvalMail = {
  id: string;
  from: string;
  subject: string;
  /** ISO 8601. */
  date: string;
  body: string;
  /** La completa el usuario a mano; null = todavía sin etiquetar. */
  expectedFolder: FolderKey | null;
};

export type EvalFile = {
  /** Las carpetas válidas, con su descripción, para saber qué poner. */
  folders: { key: FolderKey; description: string }[];
  mails: EvalMail[];
};

export type LabeledCase = EvalMail & { expectedFolder: FolderKey };

/** El archivo no se puede usar: el mensaje dice qué corregir. */
export class EvalFileError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EvalFileError";
  }
}

const FOLDER_KEYS = DEFAULT_FOLDERS.map((c) => c.key);

/**
 * Elige qué mails evaluar como lo haría el producto: el más nuevo de cada
 * conversación, sin los de `excluir` (los resúmenes de Inboxa), hasta `cantidad`.
 */
export function selectForEvaluation(
  mails: Mail[],
  exclude: Set<string>,
  count: number,
): Mail[] {
  const newestByThread = new Map<string, Mail>();
  for (const mail of mails) {
    if (exclude.has(mail.id)) continue;
    const current = newestByThread.get(mail.threadId);
    if (!current || mail.date > current.date) newestByThread.set(mail.threadId, mail);
  }
  return [...newestByThread.values()]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, count);
}

/** Arma el archivo para etiquetar: en blanco, para no sesgar al que etiqueta. */
export function buildEvalFile(mails: Mail[]): EvalFile {
  return {
    folders: DEFAULT_FOLDERS.map(({ key, description }) => ({ key, description })),
    mails: mails.map((mail) => {
      // Lo mismo que recibe la IA en el producto: así se evalúa eso.
      const { from, subject, date, body } = prepareMail(mail);
      return { id: mail.id, from, subject, date: date.toISOString(), body, expectedFolder: null };
    }),
  };
}

const evalFileSchema = z.object({
  mails: z.array(
    z.object({
      id: z.string(),
      from: z.string(),
      subject: z.string(),
      date: z.string().refine((f) => !Number.isNaN(Date.parse(f)), "no es una fecha válida"),
      body: z.string(),
      expectedFolder: z.string().nullable(),
    }),
  ),
});

/**
 * Lee el archivo etiquetado a mano. Los que siguen en null se saltean (se
 * cuentan en `sinEtiqueta`); una clave inválida corta con un mensaje claro.
 */
export function readEvalFile(text: string): { cases: LabeledCase[]; unlabeled: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new EvalFileError(
      `El archivo no es un JSON válido (¿una coma de más o una comilla sin cerrar?): ${(error as Error).message}`,
      { cause: error },
    );
  }
  const parsed = evalFileSchema.safeParse(data);
  if (!parsed.success) throw new EvalFileError(explainError(parsed.error, data));

  const cases: LabeledCase[] = [];
  let unlabeled = 0;
  for (const mail of parsed.data.mails) {
    if (mail.expectedFolder === null) {
      unlabeled++;
      continue;
    }
    if (!FOLDER_KEYS.includes(mail.expectedFolder as FolderKey)) {
      throw new EvalFileError(
        `El mail ${mail.id} ("${mail.subject}") tiene carpetaEsperada "${mail.expectedFolder}", que no existe. Valen: ${FOLDER_KEYS.join(", ")} (o null para saltearlo).`,
      );
    }
    cases.push({ ...mail, expectedFolder: mail.expectedFolder as FolderKey });
  }
  return { cases, unlabeled };
}

/** Traduce el primer problema de zod a algo que se pueda corregir a mano. */
function explainError(error: z.ZodError, data: unknown): string {
  const [problem] = error.issues;
  const [list, index, field] = problem.path;
  if (list === "mails" && typeof index === "number") {
    const mail = (data as { mails: { id?: unknown }[] }).mails[index];
    const id = typeof mail?.id === "string" ? ` (id ${mail.id})` : "";
    const fieldPart = field === undefined ? "" : `, campo "${String(field)}"`;
    return `El mail #${index + 1}${id}${fieldPart}: ${problem.message}.`;
  }
  return `El archivo no tiene la forma esperada (una lista "mails" con id, de, asunto, fecha, cuerpo y carpetaEsperada): ${z.prettifyError(error)}`;
}
