import type { FolderKey } from "@/lib/processing/folders";

/** Un mail dentro de una sección del resumen. Sin el cuerpo, a propósito. */
export type SummaryLine = {
  mailId: string;
  /** Solo el nombre del remitente (o su dirección, si no tiene nombre). */
  sender: string;
  subject: string;
  ask: string;
  deadline: string | null;
  folder: FolderKey | null;
  /** Enlace para abrir la conversación; lo arma el conector. */
  link: string;
};

/** Las secciones del resumen como datos: el texto lo pone cada idioma. */
export type SummaryContent = {
  actionRequired: SummaryLine[];
  toReply: SummaryLine[];
  /** Cuántos se ordenaron solos (confianza alta), por carpeta. */
  sorted: Partial<Record<FolderKey, number>>;
  uncertain: SummaryLine[];
};

export type StoredSummary = {
  id: string;
  /** Día local del usuario, "YYYY-MM-DD". */
  date: string;
  content: SummaryContent;
  createdAt: Date;
};

export type SummaryData = {
  date: string;
  content: SummaryContent;
  insertedMailId: string;
  labelId: string;
};

/** Dónde se guardan los resúmenes (la base, o memoria en los tests). */
export interface SummaryStore {
  /** Etiqueta usada por el último resumen del usuario, o null si nunca hubo. */
  latestLabel(userId: string): Promise<string | null>;
  /** Crea el resumen y le asigna los mails procesados de `mailIds`; devuelve su id. */
  save(userId: string, data: SummaryData, mailIds: string[]): Promise<string>;
  /** Los últimos `cantidad` resúmenes, el más nuevo primero. */
  latest(userId: string, count: number): Promise<StoredSummary[]>;
  /**
   * De `mailIds`, los que son resúmenes que dejó Inboxa. El resumen queda en la
   * bandeja de entrada: sin esto, la corrida siguiente lo clasificaría.
   */
  insertedMails(userId: string, mailIds: string[]): Promise<Set<string>>;
}

type InMemorySummary = StoredSummary & SummaryData & { userId: string };

/** Almacén de mentira para testear sin base. */
export class InMemorySummaryStore implements SummaryStore {
  /** "usuarioId mailId" → resumenId: qué mails entraron en cada resumen. */
  private linked = new Map<string, string>();
  private summaries: InMemorySummary[] = [];
  private nextId = 1;

  async latestLabel(userId: string) {
    return this.userRows(userId)[0]?.labelId ?? null;
  }

  async save(userId: string, data: SummaryData, mailIds: string[]) {
    const id = `resumen-${this.nextId++}`;
    // creadoEn creciente aunque se guarden dos en el mismo milisegundo.
    const createdAt = new Date(Date.now() + this.nextId);
    this.summaries.push({ ...data, id, userId, createdAt });
    for (const mailId of mailIds) this.linked.set(`${userId} ${mailId}`, id);
    return id;
  }

  async latest(userId: string, count: number) {
    return this.userRows(userId)
      .slice(0, count)
      .map(({ id, date, content, createdAt }) => ({ id, date, content, createdAt }));
  }

  async insertedMails(userId: string, mailIds: string[]) {
    const inserted = new Set(this.userRows(userId).map((r) => r.insertedMailId));
    return new Set(mailIds.filter((id) => inserted.has(id)));
  }

  /** Solo para tests: el resumen al que quedó vinculado un mail. */
  summaryOf(userId: string, mailId: string): string | null {
    return this.linked.get(`${userId} ${mailId}`) ?? null;
  }

  private userRows(userId: string) {
    return this.summaries
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
