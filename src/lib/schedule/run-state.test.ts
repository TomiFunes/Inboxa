import { describe, expect, test } from "vitest";
import { runState } from "./run-state";
import type { ScheduledRunRecord } from "./store";

// Buenos Aires is UTC−3 all year: 09:00 local is 12:00Z and the run opens at 08:30 (11:30Z).
const user = { workStartTime: "09:00", timeZone: "America/Argentina/Buenos_Aires" };
const clock = { runMinutes: 510, startMinutes: 540 };
const at = (iso: string) => new Date(iso);
const AFTERNOON = at("2026-12-11T13:00:00Z"); // 10:00 local, 600 minutes

function row(fields: Partial<ScheduledRunRecord>): ScheduledRunRecord {
  return {
    status: "done",
    failureKind: null,
    startedAt: at("2026-12-11T11:30:00Z"),
    finishedAt: null,
    ...fields,
  };
}

describe("runState", () => {
  test("later: before the run time, with no run yet", () => {
    expect(runState(at("2026-12-11T10:00:00Z"), user, null)).toEqual({
      kind: "later",
      ...clock,
      nowMinutes: 420,
    });
  });

  test("soon: past the run time, with no run yet", () => {
    expect(runState(at("2026-12-11T11:40:00Z"), user, null)).toEqual({
      kind: "soon",
      ...clock,
      nowMinutes: 520,
    });
  });

  test("done: when it finished, in the user's zone", () => {
    expect(runState(AFTERNOON, user, row({ finishedAt: at("2026-12-11T11:31:00Z") }))).toEqual({
      kind: "done",
      at: "08:31",
      ...clock,
      nowMinutes: 600,
    });
  });

  test("done without finishedAt uses startedAt", () => {
    expect(runState(AFTERNOON, user, row({}))).toMatchObject({ kind: "done", at: "08:30" });
  });

  test("failed keeps its kind", () => {
    expect(runState(AFTERNOON, user, row({ status: "failed", failureKind: "config" }))).toEqual({
      kind: "failed",
      failureKind: "config",
      ...clock,
      nowMinutes: 600,
    });
  });

  test("a failed row without a kind counts as generic", () => {
    expect(runState(AFTERNOON, user, row({ status: "failed" }))).toMatchObject({
      kind: "failed",
      failureKind: "generic",
    });
  });

  test("an unknown status reads as no run yet", () => {
    const weird = row({ status: "weird" as ScheduledRunRecord["status"] });
    expect(runState(AFTERNOON, user, weird)).toEqual(runState(AFTERNOON, user, null));
  });

  test("running", () => {
    expect(runState(at("2026-12-11T11:40:00Z"), user, row({ status: "running" }))).toEqual({
      kind: "running",
      ...clock,
      nowMinutes: 520,
    });
  });

  test.each(["9am", "", "24:00"])("an invalid start time %j is invalid", (workStartTime) => {
    expect(runState(AFTERNOON, { ...user, workStartTime }, null)).toEqual({ kind: "invalid" });
  });

  test("an invalid zone is invalid, even with a run", () => {
    expect(runState(AFTERNOON, { ...user, timeZone: "Mars/Base" }, row({}))).toEqual({
      kind: "invalid",
    });
  });

  test("a start at 00:10 floors the run to 00:00", () => {
    expect(runState(at("2026-12-11T03:05:00Z"), { ...user, workStartTime: "00:10" }, null)).toEqual({
      kind: "soon",
      runMinutes: 0,
      startMinutes: 10,
      nowMinutes: 5,
    });
  });
});
