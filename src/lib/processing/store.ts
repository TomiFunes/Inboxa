import type { Confidence } from "@/lib/ai/classifier";
import { DEFAULT_FOLDERS, type FolderKey } from "./folders";

/** A user folder as the orchestrator uses it. */
export type StoredFolder = {
  id: string;
  key: FolderKey;
  /** Comes from DEFAULT_FOLDERS by key: not stored in the database. */
  description: string;
  /** Off = the AI may still pick it, but Inboxa leaves those emails untouched. */
  active: boolean;
  staysInInbox: boolean;
  externalId: string | null;
};

/** What the user can change about a folder in Settings. */
export type FolderSetting = { key: FolderKey; active: boolean; staysInInbox: boolean };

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
  /** Where to open the email at the provider (built by the connector). */
  link: string;
};

/** Where the orchestrator stores what it already did (the database, or memory in the tests). */
export interface ProcessingStore {
  /** Creates the missing default folders; returns all of them (active or not), in order. */
  ensureFolders(userId: string): Promise<StoredFolder[]>;
  saveExternalId(folderId: string, externalId: string): Promise<void>;
  /** Of `mailIds`, the ones already classified before. */
  alreadyProcessedIds(userId: string, mailIds: string[]): Promise<Set<string>>;
  /** Of `threadIds`, the threads that ever went to a folder that stays in the inbox (action_required, personal). */
  protectedThreads(userId: string, threadIds: string[]): Promise<Set<string>>;
  /** Saves the email; if it was already saved, does nothing. */
  saveProcessed(userId: string, record: ProcessedRecord): Promise<void>;
  /** The 7 folders' settings, in order; folders without a row yet get their defaults. Read-only. */
  folderSettings(userId: string): Promise<FolderSetting[]>;
  /** Saves the given settings, creating the folders that do not exist yet. */
  saveFolderSettings(userId: string, settings: FolderSetting[]): Promise<void>;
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
          active: true,
          staysInInbox: definition.staysInInbox,
          position: definition.position,
          externalId: null,
        });
      }
    }
    return this.folders
      .filter((c) => c.userId === userId)
      .sort((a, b) => a.position - b.position)
      .map(({ id, key, description, active, staysInInbox, externalId }) => ({
        id,
        key,
        description,
        active,
        staysInInbox,
        externalId,
      }));
  }

  async folderSettings(userId: string) {
    return DEFAULT_FOLDERS.map((definition) => {
      const stored = this.folders.find((c) => c.userId === userId && c.key === definition.key);
      return {
        key: definition.key,
        active: stored?.active ?? true,
        staysInInbox: stored?.staysInInbox ?? definition.staysInInbox,
      };
    });
  }

  async saveFolderSettings(userId: string, settings: FolderSetting[]) {
    await this.ensureFolders(userId);
    for (const { key, active, staysInInbox } of settings) {
      const folder = this.folders.find((c) => c.userId === userId && c.key === key);
      if (folder) Object.assign(folder, { active, staysInInbox });
    }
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
