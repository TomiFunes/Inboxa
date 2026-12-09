import type { Confidence } from "@/lib/ai/classifier";
import { DEFAULT_FOLDERS, type FolderKey } from "./folders";

/** A user folder as the orchestrator uses it. */
export type StoredFolder = {
  id: string;
  key: FolderKey;
  /** Comes from DEFAULT_FOLDERS by key: not stored in the database. */
  description: string;
  staysInInbox: boolean;
  externalId: string | null;
};

/** What is saved about a classified email. Without the body, on purpose. */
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

/** Where the orchestrator stores what it already did (the database, or memory in the tests). */
export interface ProcessingStore {
  /** Creates the missing default folders; returns the active ones, in order. */
  ensureFolders(userId: string): Promise<StoredFolder[]>;
  saveExternalId(folderId: string, externalId: string): Promise<void>;
  /** Of `mailIds`, the ones already classified before. */
  alreadyProcessedIds(userId: string, mailIds: string[]): Promise<Set<string>>;
  /** Of `threadIds`, the threads that ever went to a folder that stays in the inbox (action_required, personal). */
  protectedThreads(userId: string, threadIds: string[]): Promise<Set<string>>;
  /** Saves the email; if it was already saved, does nothing. */
  saveProcessed(userId: string, record: ProcessedRecord): Promise<void>;
}

export function descriptionOf(key: string): string {
  return DEFAULT_FOLDERS.find((c) => c.key === key)?.description ?? "";
}

type InMemoryFolder = StoredFolder & { userId: string; position: number };

/** Fake store to test the orchestrator without a database. */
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
          id: `folder-db-${this.nextId++}`,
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
