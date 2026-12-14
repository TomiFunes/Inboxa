import "server-only";
import type { Confidence } from "@/lib/ai/classifier";
import { getDb } from "@/lib/db";
import { parseFolderKey, type FolderKey } from "@/lib/processing/folders";
import type { HistoryFilter } from "./group";

export const HISTORY_PAGE_SIZE = 50;
export const HISTORY_DAYS = 30;

/** One email Inboxa handled, as the History page shows it. */
export type HistoryEntry = {
  id: string;
  sender: string;
  subject: string;
  processedAt: Date;
  /** null: no folder (uncertain, or the folder was off). */
  folder: FolderKey | null;
  confidence: Confidence;
  ask: string;
  deadline: string | null;
  moved: boolean;
  /** null for emails processed before links were stored. */
  link: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A page of the user's history: newest first (ids are uuid v7, ordered by time),
 * within the last 30 days. `before` is the last id of the previous page; a value
 * that is not an id is ignored. Every query is scoped to `userId`.
 */
export async function historyPage(
  userId: string,
  { filter, before, now }: { filter: HistoryFilter; before: string | null; now: Date },
): Promise<{ entries: HistoryEntry[]; nextCursor: string | null }> {
  const since = new Date(now.getTime() - HISTORY_DAYS * 86_400_000);
  const rows = await getDb().processedMail.findMany({
    where: {
      userId,
      processedAt: { gte: since },
      ...(before && UUID.test(before) ? { id: { lt: before } } : {}),
      ...(filter === "none" ? { folderId: null } : filter ? { folder: { key: filter } } : {}),
    },
    orderBy: { id: "desc" },
    take: HISTORY_PAGE_SIZE + 1,
    include: { folder: { select: { key: true } } },
  });
  const page = rows.slice(0, HISTORY_PAGE_SIZE);
  return {
    entries: page.map((r) => ({
      id: r.id,
      sender: r.sender,
      subject: r.subject,
      processedAt: r.processedAt,
      folder: r.folder ? parseFolderKey(r.folder.key) : null,
      confidence: r.confidence as Confidence,
      ask: r.ask,
      deadline: r.deadline,
      moved: r.moved,
      link: r.link,
    })),
    nextCursor: rows.length > HISTORY_PAGE_SIZE ? page.at(-1)!.id : null,
  };
}
