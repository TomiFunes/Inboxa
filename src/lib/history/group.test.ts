import { describe, expect, test } from "vitest";
import { groupByDay, outcomeOf, parseHistoryFilter } from "./group";
import type { HistoryEntry } from "./queries";

const entry = (id: string, processedAt: string, options: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  sender: "Ana <ana@empresa.com>",
  subject: id,
  processedAt: new Date(processedAt),
  folder: "fyi",
  confidence: "high",
  ask: "",
  deadline: null,
  moved: false,
  link: null,
  ...options,
});

describe("parseHistoryFilter", () => {
  test("a folder key and none are kept", () => {
    expect(parseHistoryFilter("newsletters")).toBe("newsletters");
    expect(parseHistoryFilter("none")).toBe("none");
  });

  test("anything else means all folders", () => {
    expect(parseHistoryFilter(undefined)).toBeNull();
    expect(parseHistoryFilter("")).toBeNull();
    expect(parseHistoryFilter("<script>")).toBeNull();
    expect(parseHistoryFilter("Newsletters")).toBeNull();
  });
});

describe("outcomeOf", () => {
  test("moved, labeled or untouched", () => {
    expect(outcomeOf(entry("a", "2026-12-14T10:00Z", { moved: true }))).toBe("moved");
    expect(outcomeOf(entry("b", "2026-12-14T10:00Z", { folder: "fyi" }))).toBe("labeled");
    expect(outcomeOf(entry("c", "2026-12-14T10:00Z", { folder: null }))).toBe("untouched");
  });
});

describe("groupByDay", () => {
  const entries = [entry("late", "2026-12-14T04:00Z"), entry("early", "2026-12-14T02:00Z")];

  test("groups by the user's local day, keeping the order", () => {
    expect(groupByDay(entries, "America/Argentina/Buenos_Aires")).toEqual([
      { date: "2026-12-14", entries: [entries[0]] },
      { date: "2026-12-13", entries: [entries[1]] },
    ]);
  });

  test("in UTC both are the same day", () => {
    expect(groupByDay(entries, "UTC")).toEqual([{ date: "2026-12-14", entries }]);
  });

  test("an invalid time zone groups by UTC", () => {
    expect(groupByDay(entries, "Mars/Base")).toEqual([{ date: "2026-12-14", entries }]);
  });

  test("no entries, no days", () => {
    expect(groupByDay([], "UTC")).toEqual([]);
  });
});
