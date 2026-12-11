export type RunStatus = "running" | "done" | "failed";
export type FailureKind = "reconnect" | "config" | "generic";
export type RunOutcome = { status: "done" } | { status: "failed"; failureKind: FailureKind };

/** A Gmail-connected user, with the date of their latest scheduled run (any status). */
export type ScheduleCandidate = {
  id: string;
  workStartTime: string;
  timeZone: string;
  language: string;
  lastRunDate: string | null;
};

/** One scheduled run per user and local day (`date` is the user's "YYYY-MM-DD"). */
export interface ScheduledRunStore {
  /** Only users with Gmail connected. */
  candidates(): Promise<ScheduleCandidate[]>;
  /** Takes the day as `running`. False if that user already has a run on that date. */
  claim(userId: string, date: string, now: Date): Promise<boolean>;
  finish(userId: string, date: string, outcome: RunOutcome, now: Date): Promise<void>;
  /** `running` rows started before the cut become failed/generic. Returns how many. */
  failStuck(startedBefore: Date, now: Date): Promise<number>;
  /** The failure kind of that day's run, or null if it did not fail. */
  failedToday(userId: string, date: string): Promise<FailureKind | null>;
  /** That day's failed run becomes done (a manual run made up for it). */
  resolveToday(userId: string, date: string): Promise<void>;
}

type Row = {
  userId: string;
  date: string;
  status: RunStatus;
  failureKind: FailureKind | null;
  startedAt: Date;
  finishedAt: Date | null;
};

type SeedUser = Omit<ScheduleCandidate, "lastRunDate"> & { gmailConnected: boolean };

/** In-memory double for the tests: it meets the same contract as PrismaScheduledRunStore. */
export class InMemoryScheduledRunStore implements ScheduledRunStore {
  private readonly runs: Row[] = [];
  private readonly users: SeedUser[];

  constructor({ users }: { users: SeedUser[] }) {
    this.users = users;
  }

  /** For assertions in tests. */
  rows(): ReadonlyArray<Pick<Row, "userId" | "date" | "status" | "failureKind">> {
    return this.runs.map(({ userId, date, status, failureKind }) => ({
      userId,
      date,
      status,
      failureKind,
    }));
  }

  async candidates() {
    return this.users
      .filter((u) => u.gmailConnected)
      .map(({ id, workStartTime, timeZone, language }) => ({
        id,
        workStartTime,
        timeZone,
        language,
        lastRunDate:
          this.runs
            .filter((r) => r.userId === id)
            .map((r) => r.date)
            .sort()
            .at(-1) ?? null,
      }));
  }

  async claim(userId: string, date: string, now: Date) {
    if (this.find(userId, date)) return false;
    this.runs.push({ userId, date, status: "running", failureKind: null, startedAt: now, finishedAt: null });
    return true;
  }

  async finish(userId: string, date: string, outcome: RunOutcome, now: Date) {
    const row = this.find(userId, date);
    if (!row) return;
    row.status = outcome.status;
    row.failureKind = outcome.status === "failed" ? outcome.failureKind : null;
    row.finishedAt = now;
  }

  async failStuck(startedBefore: Date, now: Date) {
    const stuck = this.runs.filter((r) => r.status === "running" && r.startedAt < startedBefore);
    for (const row of stuck) {
      row.status = "failed";
      row.failureKind = "generic";
      row.finishedAt = now;
    }
    return stuck.length;
  }

  async failedToday(userId: string, date: string) {
    const row = this.find(userId, date);
    return row?.status === "failed" ? row.failureKind : null;
  }

  async resolveToday(userId: string, date: string) {
    const row = this.find(userId, date);
    if (row?.status !== "failed") return;
    row.status = "done";
    row.failureKind = null;
  }

  private find(userId: string, date: string) {
    return this.runs.find((r) => r.userId === userId && r.date === date);
  }
}
