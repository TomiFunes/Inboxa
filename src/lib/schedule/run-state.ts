import {
  dueAt,
  formatMinutes,
  isValidTimeZone,
  localClock,
  parseWorkStartTime,
  type ScheduleUser,
} from "./clock";
import type { FailureKind, ScheduledRunRecord } from "./store";

/** The user's local day in minutes: when Inboxa runs, when they start, and now. */
export type TrackClock = { runMinutes: number; startMinutes: number; nowMinutes: number };

export type RunState =
  | { kind: "invalid" }
  | ({ kind: "done"; at: string } & TrackClock)
  | ({ kind: "failed"; failureKind: FailureKind } & TrackClock)
  | ({ kind: "running" | "later" | "soon" } & TrackClock);

/**
 * Today's automatic run, as the panel tells it. `today` is the ScheduledRun row
 * of the user's LOCAL date, or null. Without a row: "later" before the run time,
 * "soon" past it (the cron calls every 15 minutes). A bad time or zone stored in
 * the database is "invalid", never an exception.
 */
export function runState(
  now: Date,
  user: ScheduleUser,
  today: ScheduledRunRecord | null,
): RunState {
  const startMinutes = parseWorkStartTime(user.workStartTime);
  if (startMinutes === null || !isValidTimeZone(user.timeZone)) return { kind: "invalid" };
  const clock: TrackClock = {
    runMinutes: dueAt(user),
    startMinutes,
    nowMinutes: localClock(now, user.timeZone).minutes,
  };
  const noRun: RunState = { kind: clock.nowMinutes < clock.runMinutes ? "later" : "soon", ...clock };
  if (!today) return noRun;
  switch (today.status) {
    case "done": {
      const finished = today.finishedAt ?? today.startedAt;
      return { kind: "done", at: formatMinutes(localClock(finished, user.timeZone).minutes), ...clock };
    }
    case "failed":
      return { kind: "failed", failureKind: today.failureKind ?? "generic", ...clock };
    case "running":
      return { kind: "running", ...clock };
    default:
      // A status this code does not know (a newer version wrote it): as if
      // there were no run yet, rather than breaking the page.
      return noRun;
  }
}
