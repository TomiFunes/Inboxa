import type { FolderKey } from "@/lib/processing/folders";

/** An email inside a summary section. Without the body, on purpose. */
export type SummaryLine = {
  mailId: string;
  /** Only the sender's name (or their address, if they have no name). */
  sender: string;
  subject: string;
  ask: string;
  deadline: string | null;
  folder: FolderKey | null;
  /** Link to open the thread; the connector builds it. */
  link: string;
};

/** The summary sections as data: each language supplies the text. */
export type SummaryContent = {
  actionRequired: SummaryLine[];
  toReply: SummaryLine[];
  /** How many were sorted on their own (high confidence), by folder. */
  sorted: Partial<Record<FolderKey, number>>;
  uncertain: SummaryLine[];
};

export type StoredSummary = {
  id: string;
  /** The user's local day, "YYYY-MM-DD". */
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

/** Where the summaries are stored (the database, or memory in the tests). */
export interface SummaryStore {
  /** Label used by the user's latest summary, or null if there never was one. */
  latestLabel(userId: string): Promise<string | null>;
  /** Creates the summary and assigns it the processed emails in `mailIds`; returns its id. */
  save(userId: string, data: SummaryData, mailIds: string[]): Promise<string>;
  /** The latest `count` summaries, newest first. */
  latest(userId: string, count: number): Promise<StoredSummary[]>;
  /**
   * Of `mailIds`, the ones that are summaries Inboxa left. The summary stays in the
   * inbox: without this, the next run would classify it.
   */
  insertedMails(userId: string, mailIds: string[]): Promise<Set<string>>;
}

type InMemorySummary = StoredSummary & SummaryData & { userId: string };

/** Fake store to test without a database. */
export class InMemorySummaryStore implements SummaryStore {
  /** "userId mailId" → summaryId: which emails went into each summary. */
  private linked = new Map<string, string>();
  private summaries: InMemorySummary[] = [];
  private nextId = 1;

  async latestLabel(userId: string) {
    return this.userRows(userId)[0]?.labelId ?? null;
  }

  async save(userId: string, data: SummaryData, mailIds: string[]) {
    const id = `summary-${this.nextId++}`;
    // createdAt increasing even if two are saved in the same millisecond.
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

  /** Only for tests: the summary an email was linked to. */
  summaryOf(userId: string, mailId: string): string | null {
    return this.linked.get(`${userId} ${mailId}`) ?? null;
  }

  private userRows(userId: string) {
    return this.summaries
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
