import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { DEFAULT_FOLDERS, parseFolderKey } from "./folders";
import {
  descriptionOf,
  type ProcessingStore,
  type StoredFolder,
  type ProcessedRecord,
} from "./store";

/** El almacén real: tablas `carpetas` y `mails_procesados`. */
export class PrismaProcessingStore implements ProcessingStore {
  constructor(private readonly db: PrismaClient = getDb()) {}

  async ensureFolders(userId: string): Promise<StoredFolder[]> {
    // Old keys mean the data migration is missing: fail before writing anything.
    const existing = await this.db.folder.findMany({ where: { userId }, select: { key: true } });
    for (const { key } of existing) parseFolderKey(key);
    // upsert con update vacío: crea la que falta y no toca la que ya existe.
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
      where: { userId, active: true },
      orderBy: { position: "asc" },
    });
    return folders.map((c) => ({
      id: c.id,
      key: parseFolderKey(c.key),
      description: descriptionOf(c.key),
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
      // P2002 = ya existe (usuarioId, mailId): otra corrida lo registró antes.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return;
      }
      throw error;
    }
  }
}

