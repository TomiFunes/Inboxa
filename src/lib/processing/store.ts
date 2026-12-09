import type { Confidence } from "@/lib/ai/classifier";
import { DEFAULT_FOLDERS, type FolderKey } from "./folders";

/** Una carpeta del usuario tal como la usa el orquestador. */
export type StoredFolder = {
  id: string;
  key: FolderKey;
  /** Sale de CARPETAS_POR_DEFECTO según la clave: no se guarda en la base. */
  description: string;
  staysInInbox: boolean;
  externalId: string | null;
};

/** Lo que queda registrado de un mail clasificado. Sin el cuerpo, a propósito. */
export type ProcessedRecord = {
  mailId: string;
  threadId: string;
  folderId: string | null;
  confidence: Confidence;
  ask: string;
  deadline: string | null;
  moved: boolean;
  sender: string;
  subject: string;
  receivedAt: Date;
};

/** Dónde guarda el orquestador lo que ya hizo (la base, o memoria en los tests). */
export interface ProcessingStore {
  /** Crea las carpetas por defecto que falten; devuelve las activas, por orden. */
  ensureFolders(userId: string): Promise<StoredFolder[]>;
  saveExternalId(folderId: string, externalId: string): Promise<void>;
  /** De `mailIds`, los que ya se clasificaron antes. */
  alreadyProcessedIds(userId: string, mailIds: string[]): Promise<Set<string>>;
  /** De `hiloIds`, las conversaciones que alguna vez fueron a una carpeta que queda en la bandeja (action_required, personal). */
  protectedThreads(userId: string, threadIds: string[]): Promise<Set<string>>;
  /** Registra el mail; si ya estaba registrado, no hace nada. */
  saveProcessed(userId: string, record: ProcessedRecord): Promise<void>;
}

export function descriptionOf(key: string): string {
  return DEFAULT_FOLDERS.find((c) => c.key === key)?.description ?? "";
}

type InMemoryFolder = StoredFolder & { userId: string; position: number };

/** Almacén de mentira para testear el orquestador sin base. */
export class InMemoryProcessingStore implements ProcessingStore {
  readonly records: (ProcessedRecord & { userId: string })[] = [];
  private folders: InMemoryFolder[] = [];
  private nextId = 1;

  async ensureFolders(userId: string) {
    for (const definition of DEFAULT_FOLDERS) {
      const exists = this.folders.some(
        (c) => c.userId === userId && c.key === definition.key,
      );
      if (!exists) {
        this.folders.push({
          id: `carpeta-db-${this.nextId++}`,
          userId,
          key: definition.key,
          description: definition.description,
          staysInInbox: definition.staysInInbox,
          position: definition.position,
          externalId: null,
        });
      }
    }
    return this.folders
      .filter((c) => c.userId === userId)
      .sort((a, b) => a.position - b.position)
      .map(({ id, key, description, staysInInbox, externalId }) => ({
        id,
        key,
        description,
        staysInInbox,
        externalId,
      }));
  }

  async saveExternalId(folderId: string, externalId: string) {
    const folder = this.folders.find((c) => c.id === folderId);
    if (folder) folder.externalId = externalId;
  }

  async alreadyProcessedIds(userId: string, mailIds: string[]) {
    return new Set(
      this.records
        .filter((r) => r.userId === userId && mailIds.includes(r.mailId))
        .map((r) => r.mailId),
    );
  }

  async protectedThreads(userId: string, threadIds: string[]) {
    const ids = new Set(
      this.folders
        .filter((c) => c.userId === userId && c.staysInInbox)
        .map((c) => c.id),
    );
    return new Set(
      this.records
        .filter(
          (r) =>
            r.userId === userId &&
            threadIds.includes(r.threadId) &&
            r.folderId !== null &&
            ids.has(r.folderId),
        )
        .map((r) => r.threadId),
    );
  }

  async saveProcessed(userId: string, record: ProcessedRecord) {
    const exists = this.records.some(
      (r) => r.userId === userId && r.mailId === record.mailId,
    );
    if (!exists) this.records.push({ ...record, userId });
  }
}
