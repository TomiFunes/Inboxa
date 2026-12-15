import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { DEFAULT_FOLDERS, parseFolderKey } from "./folders";
import {
  descriptionOf,
  type ProcessingStore,
  type StoredFolder,
  type FolderSetting,
  type ProcessedRecord,
} from "./store";

/** The real store: tables `carpetas` and `mails_procesados`. */
export class PrismaProcessingStore implements ProcessingStore {
  constructor(private readonly db: PrismaClient = getDb()) {}

  async ensureFolders(userId: string): Promise<StoredFolder[]> {
    // Old keys mean the data migration is missing: fail before writing anything.
    const existing = await this.db.folder.findMany({ where: { userId }, select: { key: true } });
    for (const { key } of existing) parseFolderKey(key);
    // upsert with an empty update: creates the missing one and leaves the existing one alone.
    await Promise.all(
      DEFAULT_FOLDERS.map((definition) =>
        this.db.folder.upsert({
          where: { userId_key: { userId, key: definition.key } },
          create: {
            userId,
            key: definition.key,
            staysInInbox: definition.staysInInbox,
            position: definition.position,
          },
          update: {},
        }),
      ),
    );
    const folders = await this.db.folder.findMany({
      where: { userId },
      orderBy: { position: "asc" },
    });
    return folders.map((c) => ({
      id: c.id,
      key: parseFolderKey(c.key),
      description: descriptionOf(c.key),
      active: c.active,
      staysInInbox: c.staysInInbox,
      externalId: c.externalId,
    }));
  }

  async saveExternalId(folderId: string, externalId: string) {
    await this.db.folder.update({ where: { id: folderId }, data: { externalId } });
  }

  async alreadyProcessedIds(userId: string, mailIds: string[]) {
    if (mailIds.length === 0) return new Set<string>();
    const rows = await this.db.processedMail.findMany({
      where: { userId, mailId: { in: mailIds } },
      select: { mailId: true },
    });
    return new Set(rows.map((f) => f.mailId));
  }

  async protectedThreads(userId: string, threadIds: string[]) {
    if (threadIds.length === 0) return new Set<string>();
    const rows = await this.db.processedMail.findMany({
      where: {
        userId,
        threadId: { in: threadIds },
        folder: { staysInInbox: true },
      },
      select: { threadId: true },
      distinct: ["threadId"],
    });
    return new Set(rows.map((f) => f.threadId));
  }

  async saveProcessed(userId: string, record: ProcessedRecord) {
    try {
      await this.db.processedMail.create({ data: { userId, ...record } });
    } catch (error) {
      // P2002 = (userId, mailId) already exists: another run saved it first.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return;
      }
      throw error;
    }
  }

  async folderSettings(userId: string): Promise<FolderSetting[]> {
    const rows = await this.db.folder.findMany({
      where: { userId },
      select: { key: true, active: true, staysInInbox: true },
    });
    return DEFAULT_FOLDERS.map((definition) => {
      const stored = rows.find((r) => r.key === definition.key);
      return {
        key: definition.key,
        active: stored?.active ?? true,
        staysInInbox: stored?.staysInInbox ?? definition.staysInInbox,
      };
    });
  }

  async saveFolderSettings(userId: string, settings: FolderSetting[]) {
    await this.db.$transaction(
      settings.map(({ key, active, staysInInbox }) => {
        const definition = DEFAULT_FOLDERS.find((d) => d.key === key)!;
        return this.db.folder.upsert({
          where: { userId_key: { userId, key } },
          create: { userId, key, active, staysInInbox, position: definition.position },
          update: { active, staysInInbox },
        });
      }),
    );
  }
}
