/** Cuántas direcciones personales puede marcar cada usuario. */
export const MAX_PERSONAL_SENDERS = 200;

export type PersonalSender = { id: string; email: string };

export type AddResult = "added" | "already-added" | "limit";

/** Las direcciones que el usuario marcó como personales. Los emails llegan ya normalizados. */
export interface SenderStore {
  /** Ordenadas por email. */
  list(userId: string): Promise<PersonalSender[]>;
  add(userId: string, email: string): Promise<AddResult>;
  /** Solo borra si el id es de ese usuario. */
  remove(userId: string, id: string): Promise<void>;
}

type Row = PersonalSender & { userId: string };

/** Doble en memoria para los tests: cumple el mismo contrato que AlmacenRemitentesPrisma. */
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
