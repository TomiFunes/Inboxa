import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import type { SummaryStore, SummaryData, StoredSummary } from "./store";
import { readStoredContent, type StoredContent } from "./stored-content";

/** The real store: table `resumenes` (and `mails_procesados.resumen_id`). */
export class PrismaSummaryStore implements SummaryStore {
  constructor(private readonly db: PrismaClient = getDb()) {}

  async latestLabel(userId: string): Promise<string | null> {
    const latest = await this.db.summary.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { labelId: true },
    });
    return latest?.labelId ?? null;
  }

  async save(userId: string, data: SummaryData, mailIds: string[]): Promise<string> {
    // In a transaction: either the summary stays with its emails linked, or nothing.
    return this.db.$transaction(async (tx) => {
      const summary = await tx.summary.create({
        // The content is saved as it is (v2); `satisfies` breaks the build if it
        // ever stops matching what readStoredContent reads.
        data: { userId, ...data, content: data.content satisfies StoredContent },
        select: { id: true },
      });
      if (mailIds.length > 0) {
        await tx.processedMail.updateMany({
          where: { userId, mailId: { in: mailIds } },
          data: { summaryId: summary.id },
        });
      }
      return summary.id;
    });
  }

  async insertedMails(userId: string, mailIds: string[]): Promise<Set<string>> {
    if (mailIds.length === 0) return new Set();
    const rows = await this.db.summary.findMany({
      where: { userId, insertedMailId: { in: mailIds } },
      select: { insertedMailId: true },
    });
    return new Set(rows.map((f) => f.insertedMailId));
  }

  async latest(userId: string, count: number): Promise<StoredSummary[]> {
    const rows = await this.db.summary.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: count,
      select: { id: true, date: true, content: true, createdAt: true },
    });
    return rows.map((f) => ({ ...f, content: readStoredContent(f.content) }));
  }
}
