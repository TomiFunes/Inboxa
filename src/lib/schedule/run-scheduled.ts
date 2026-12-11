import { AiConfigurationError } from "@/lib/ai/classifier";
import { MailConnectionError } from "@/lib/mail/types";
import type { RunResult } from "@/lib/summary/process-and-summarize";
import { dueAt, isDue, isValidTimeZone, localClock, parseWorkStartTime } from "./clock";
import type { RunOutcome, ScheduleCandidate, ScheduledRunStore } from "./store";

/** No new user is started after this long: one run can take minutes, and the platform cuts at 300 s. */
export const START_BUDGET_MS = 60_000;
/** A run still "running" after this long died with its invocation. */
export const STUCK_AFTER_MS = 15 * 60_000;

export type ScheduleReport = {
  due: number;
  processed: number;
  failed: number;
  /** Another call had already claimed the day. */
  skipped: number;
  /** Left for the next call: the start budget was spent. */
  deferred: number;
  /** Runs found stuck and marked failed. */
  stuck: number;
};

export type ScheduleDeps = {
  store: ScheduledRunStore;
  /** A full run for one user; null if they have no mail connector. */
  runUser: (user: ScheduleCandidate) => Promise<RunResult | null>;
  clock: () => Date;
  startBudgetMs?: number;
};

/**
 * One scheduler tick: runs every due user once for their local day, one at a
 * time, oldest-due first. One user's failure never stops the others.
 */
export async function runScheduled(deps: ScheduleDeps): Promise<ScheduleReport> {
  const { store, runUser, clock, startBudgetMs = START_BUDGET_MS } = deps;
  const start = clock();
  const stuck = await store.failStuck(new Date(start.getTime() - STUCK_AFTER_MS), start);
  if (stuck > 0) console.warn("[schedule]", stuck, "stuck runs marked failed");

  const candidates = await store.candidates();
  for (const c of candidates) {
    if (parseWorkStartTime(c.workStartTime) === null || !isValidTimeZone(c.timeZone)) {
      // The settings form prevents it; if it is in the database anyway, someone has to know.
      console.warn("[schedule] skipped user", c.id, "with an invalid work start time or time zone");
    }
  }
  const due = candidates
    .filter((c) => isDue(start, c, c.lastRunDate))
    .sort((a, b) => dueAt(a) - dueAt(b));

  const report: ScheduleReport = {
    due: due.length,
    processed: 0,
    failed: 0,
    skipped: 0,
    deferred: 0,
    stuck,
  };
  for (const user of due) {
    if (clock().getTime() - start.getTime() >= startBudgetMs) {
      report.deferred++;
      continue;
    }
    const { date } = localClock(start, user.timeZone);
    try {
      if (!(await store.claim(user.id, date, clock()))) {
        report.skipped++;
        continue;
      }
    } catch (error) {
      // A database error is this user's failure, not the whole tick's: the next user still runs.
      console.error("[schedule] could not claim the day for user", user.id, error);
      report.failed++;
      continue;
    }
    const outcome = await runOne(user, runUser);
    try {
      await store.finish(user.id, date, outcome, clock());
    } catch (error) {
      // The row stays "running" and a later tick marks it failed: count it as failed now.
      console.error("[schedule] could not record the run for user", user.id, error);
      report.failed++;
      continue;
    }
    if (outcome.status === "done") report.processed++;
    else report.failed++;
  }
  return report;
}

async function runOne(
  user: ScheduleCandidate,
  runUser: ScheduleDeps["runUser"],
): Promise<RunOutcome> {
  try {
    const result = await runUser(user);
    if (!result) return { status: "failed", failureKind: "reconnect" };
    if (result.summary === "failed") {
      // The inbox is sorted: the day counts as done; the summary error is already logged.
      console.warn("[schedule] user", user.id, "sorted, but the summary was not delivered");
    }
    return { status: "done" };
  } catch (error) {
    // User ids only: never addresses or mail content in the logs.
    console.error("[schedule] run failed for user", user.id, error);
    if (error instanceof MailConnectionError) return { status: "failed", failureKind: "reconnect" };
    if (error instanceof AiConfigurationError) return { status: "failed", failureKind: "config" };
    return { status: "failed", failureKind: "generic" };
  }
}
