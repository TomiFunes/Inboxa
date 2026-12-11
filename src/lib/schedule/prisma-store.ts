import "server-only";
import { getDb } from "@/lib/db";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { includesGmailScope } from "@/lib/auth/scopes";
import type {
  FailureKind,
  RunOutcome,
  RunStatus,
  ScheduleCandidate,
  ScheduledRunRecord,
  ScheduledRunStore,
} from "./store";

const FAILURE_KINDS: readonly string[] = ["reconnect", "config", "generic"] satisfies FailureKind[];

/** The real store: table `corridas_programadas`. */
export class PrismaScheduledRunStore implements ScheduledRunStore {
  constructor(private readonly db: PrismaClient = getDb()) {}

  async candidates(): Promise<ScheduleCandidate[]> {
    // One query: users with a Google account, their scope and their latest run.
    // The scope is filtered here, with the same rule the rest of the app uses.
    const users = await this.db.user.findMany({
      where: { accounts: { some: { providerId: "google" } } },
      select: {
        id: true,
        workStartTime: true,
        timeZone: true,
        language: true,
        accounts: { where: { providerId: "google" }, select: { scope: true } },
        scheduledRuns: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
      },
    });
    return users
      .filter((u) => u.accounts.some((a) => includesGmailScope(a.scope)))
      .map((u) => ({
        id: u.id,
        workStartTime: u.workStartTime,
        timeZone: u.timeZone,
        language: u.language,
        lastRunDate: u.scheduledRuns[0]?.date ?? null,
      }));
  }

  async claim(userId: string, date: string, now: Date): Promise<boolean> {
    try {
      await this.db.scheduledRun.create({
        data: { userId, date, status: "running", startedAt: now },
      });
      return true;
    } catch (error) {
      // P2002 = another call claimed this user's day first: the unique key decides.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return false;
      }
      throw error;
    }
  }

  async finish(userId: string, date: string, outcome: RunOutcome, now: Date) {
    await this.db.scheduledRun.updateMany({
      where: { userId, date },
      data: {
        status: outcome.status,
        failureKind: outcome.status === "failed" ? outcome.failureKind : null,
        finishedAt: now,
      },
    });
  }

  async failStuck(startedBefore: Date, now: Date): Promise<number> {
    const { count } = await this.db.scheduledRun.updateMany({
      where: { status: "running", startedAt: { lt: startedBefore } },
      data: { status: "failed", failureKind: "generic", finishedAt: now },
    });
    return count;
  }

  async runOn(userId: string, date: string): Promise<ScheduledRunRecord | null> {
    const run = await this.db.scheduledRun.findUnique({
      where: { userId_date: { userId, date } },
      select: { status: true, failureKind: true, startedAt: true, finishedAt: true },
    });
    if (!run) return null;
    const failed = run.status === "failed";
    return {
      // Only this store writes the column, always one of RunStatus.
      status: run.status as RunStatus,
      // A kind this code does not know (written by a newer version) reads as generic.
      failureKind: !failed
        ? null
        : FAILURE_KINDS.includes(run.failureKind ?? "")
          ? (run.failureKind as FailureKind)
          : "generic",
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
    };
  }

  async resolveToday(userId: string, date: string, now: Date) {
    await this.db.scheduledRun.updateMany({
      where: { userId, date, status: "failed" },
      data: { status: "done", failureKind: null, finishedAt: now },
    });
  }
}
