/** How many personal addresses each user can mark. */
export const MAX_PERSONAL_SENDERS = 200;

export type PersonalSender = { id: string; email: string };

export type AddResult = "added" | "already-added" | "limit";

/** The addresses the user marked as personal. The emails arrive already normalized. */
export interface SenderStore {
  /** Sorted by email. */
  list(userId: string): Promise<PersonalSender[]>;
  add(userId: string, email: string): Promise<AddResult>;
  /** Only deletes if the id belongs to that user. */
  remove(userId: string, id: string): Promise<void>;
}

type Row = PersonalSender & { userId: string };

/** In-memory double for the tests: it meets the same contract as PrismaSenderStore. */
export class InMemorySenderStore implements SenderStore {
  private rows: Row[] = [];
  private readonly limit: number;

  constructor({ limit = MAX_PERSONAL_SENDERS }: { limit?: number } = {}) {
    this.limit = limit;
  }

  async list(userId: string) {
    return this.rows
      .filter((f) => f.userId === userId)
      .map(({ id, email }) => ({ id, email }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async add(userId: string, email: string): Promise<AddResult> {
    const userRows = this.rows.filter((f) => f.userId === userId);
    if (userRows.some((f) => f.email === email)) return "already-added";
    if (userRows.length >= this.limit) return "limit";
    this.rows.push({ id: crypto.randomUUID(), userId, email });
    return "added";
  }

  async remove(userId: string, id: string) {
    this.rows = this.rows.filter((f) => !(f.id === id && f.userId === userId));
  }
}
