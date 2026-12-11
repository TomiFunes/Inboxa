/** The scheduled run starts this many minutes before the user's work start time. */
export const LEAD_MINUTES = 30;

/** What the scheduler needs to know about a user to decide when they run. */
export type ScheduleUser = { workStartTime: string; timeZone: string };

/**
 * Local date ("YYYY-MM-DD") and minutes since local midnight of an instant in
 * a time zone. Intl handles daylight saving time. Throws RangeError on an invalid zone.
 */
export function localClock(now: Date, timeZone: string): { date: string; minutes: number } {
  // en-CA formats dates as YYYY-MM-DD; h23 keeps midnight as 00, not 24.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minutes: Number(part("hour")) * 60 + Number(part("minute")),
  };
}

/** "HH:mm" (00:00–23:59) to minutes since midnight; anything else is null. */
export function parseWorkStartTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Minutes since midnight to "HH:mm" (24 h, like the rest of the app). */
export function formatMinutes(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function isValidTimeZone(zone: string): boolean {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/**
 * The local minute the user's window opens: 30 minutes before their start
 * time, but never before midnight (the run stays on the same local day).
 */
export function dueAt(user: ScheduleUser): number {
  return Math.max(0, (parseWorkStartTime(user.workStartTime) ?? 0) - LEAD_MINUTES);
}

/**
 * Is it time for this user's run? From 30 minutes before their start time
 * until the end of their local day, if they have not run on that local date.
 * A bad time or zone stored in the database is never due (and never throws).
 */
export function isDue(now: Date, user: ScheduleUser, lastRunDate: string | null): boolean {
  if (parseWorkStartTime(user.workStartTime) === null) return false;
  if (!isValidTimeZone(user.timeZone)) return false;
  const { date, minutes } = localClock(now, user.timeZone);
  return lastRunDate !== date && minutes >= dueAt(user);
}
