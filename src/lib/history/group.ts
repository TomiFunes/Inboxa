import { isValidTimeZone } from "@/lib/schedule/clock";
import { localDate } from "@/lib/summary/content";
import { FOLDER_KEYS, type FolderKey } from "@/lib/processing/folders";
import type { HistoryEntry } from "./queries";

/** A folder key, "none" (emails without a folder) or null (all of them). */
export type HistoryFilter = FolderKey | "none" | null;

/** What happened to an email in the user's inbox. */
export type Outcome = "moved" | "labeled" | "untouched";

/** The `folder` query parameter of the History page; anything unknown means all. */
export function parseHistoryFilter(value: string | undefined): HistoryFilter {
  if (value === "none") return "none";
  return (FOLDER_KEYS as readonly string[]).includes(value ?? "") ? (value as FolderKey) : null;
}

export function outcomeOf(entry: Pick<HistoryEntry, "moved" | "folder">): Outcome {
  if (entry.moved) return "moved";
  return entry.folder ? "labeled" : "untouched";
}

/**
 * Splits the entries by the user's local day ("YYYY-MM-DD"), keeping their
 * order. A time zone the engine does not know falls back to UTC.
 */
export function groupByDay(
  entries: HistoryEntry[],
  timeZone: string,
): { date: string; entries: HistoryEntry[] }[] {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const days: { date: string; entries: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const date = localDate(entry.processedAt, zone);
    const last = days.at(-1);
    if (last?.date === date) last.entries.push(entry);
    else days.push({ date, entries: [entry] });
  }
  return days;
}
