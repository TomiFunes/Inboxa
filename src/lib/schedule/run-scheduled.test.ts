import { afterEach, describe, expect, test, vi } from "vitest";
import { AiConfigurationError } from "@/lib/ai/classifier";
import { MailConnectionError } from "@/lib/mail/types";
import type { RunResult } from "@/lib/summary/process-and-summarize";
import { runScheduled } from "./run-scheduled";
import { InMemoryScheduledRunStore, type ScheduleCandidate } from "./store";

const ZONE = "America/Argentina/Buenos_Aires"; // UTC-3
const TODAY = "2026-12-11";
/** 10:00 in Buenos Aires: a 09:00 user is due (from 08:30), a 12:00 one is not. */
const TEN_AM = new Date("2026-12-11T10:00:00-03:00");

const RESULT: RunResult = {
  processing: { processed: 1, moved: 1, uncertain: 0, failed: 0, byFolder: {}, mails: [] },
  summary: "delivered",
};

function user(id: string, workStartTime = "09:00") {
  return { id, workStartTime, timeZone: ZONE, language: "en", gmailConnected: true };
}

function setup(users: ReturnType<typeof user>[], now = TEN_AM) {
  const store = new InMemoryScheduledRunStore({ users });
  const ran: string[] = [];
  let runUser = async (c: ScheduleCandidate): Promise<RunResult | null> => {
    ran.push(c.id);
    return RESULT;
  };
  const deps = {
    store,
    clock: () => now,
    runUser: (c: ScheduleCandidate) => runUser(c),
  };
  return {
    store,
    ran,
    deps,
    setRunUser(fn: typeof runUser) {
      runUser = async (c) => {
        ran.push(c.id);
        return fn(c);
      };
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("runScheduled", () => {
  test("runs only due users", async () => {
    const { store, ran, deps } = setup([
      user("early", "08:00"),
      user("nine"),
      user("noon", "12:00"),
      user("done-today"),
    ]);
    await store.claim("done-today", TODAY, TEN_AM);
    await store.finish("done-today", TODAY, { status: "done" }, TEN_AM);

    const report = await runScheduled(deps);

    expect(ran.sort()).toEqual(["early", "nine"]);
    expect(report).toMatchObject({ due: 2, processed: 2, failed: 0, deferred: 0 });
    expect(store.rows().filter((r) => r.status === "done").map((r) => r.userId).sort()).toEqual([
      "done-today",
      "early",
      "nine",
    ]);
  });

  test("runs the oldest-due user first", async () => {
    const { ran, deps } = setup([user("nine"), user("early", "08:00")]);
    await runScheduled(deps);
    expect(ran).toEqual(["early", "nine"]);
  });

  test("one user's failure does not stop the next", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, ran, setRunUser, deps } = setup([user("a", "08:00"), user("b")]);
    setRunUser(async (c) => {
      if (c.id === "a") throw new Error("boom");
      return RESULT;
    });

    const report = await runScheduled(deps);

    expect(ran).toEqual(["a", "b"]);
    expect(report).toMatchObject({ failed: 1, processed: 1 });
    expect(store.rows().find((r) => r.userId === "a")).toMatchObject({
      status: "failed",
      failureKind: "generic",
    });
  });

  test.each([
    ["a result", async () => RESULT, { status: "done", failureKind: null }],
    [
      "a run whose summary failed (the inbox is sorted)",
      async () => ({ ...RESULT, summary: "failed" as const }),
      { status: "done", failureKind: null },
    ],
    ["no mail connector", async () => null, { status: "failed", failureKind: "reconnect" }],
    [
      "MailConnectionError",
      async () => {
        throw new MailConnectionError("revoked");
      },
      { status: "failed", failureKind: "reconnect" },
    ],
    [
      "AiConfigurationError",
      async () => {
        throw new AiConfigurationError("no model");
      },
      { status: "failed", failureKind: "config" },
    ],
  ])("maps each outcome to its status: %s", async (_name, outcome, expected) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { store, setRunUser, deps } = setup([user("u")]);
    setRunUser(outcome);
    await runScheduled(deps);
    expect(store.rows()).toEqual([{ userId: "u", date: TODAY, ...expected }]);
  });

  test("marks stuck runs failed before starting", async () => {
    const { store, ran, deps } = setup([user("stuck")]);
    await store.claim("stuck", TODAY, new Date(TEN_AM.getTime() - 16 * 60_000));

    const report = await runScheduled(deps);

    expect(report.stuck).toBe(1);
    expect(ran).toEqual([]);
    expect(store.rows()).toEqual([
      { userId: "stuck", date: TODAY, status: "failed", failureKind: "generic" },
    ]);
  });

  test("defers users once the start budget is spent", async () => {
    let now = TEN_AM.getTime();
    const { store, ran, setRunUser, deps } = setup([user("a", "08:00"), user("b"), user("c")]);
    setRunUser(async () => {
      now += 61_000; // each run takes longer than the whole start budget
      return RESULT;
    });

    const report = await runScheduled({ ...deps, clock: () => new Date(now) });

    expect(ran).toEqual(["a"]);
    expect(report).toMatchObject({ due: 3, processed: 1, deferred: 2 });
    expect(store.rows().map((r) => r.userId)).toEqual(["a"]);
  });

  test("a claim taken by another call is skipped", async () => {
    const { store, ran, deps } = setup([user("u")]);
    // Another call claimed it between reading the candidates and claiming.
    const candidates = store.candidates.bind(store);
    vi.spyOn(store, "candidates").mockImplementation(async () => {
      const list = await candidates();
      await store.claim("u", TODAY, TEN_AM);
      return list;
    });

    const report = await runScheduled(deps);

    expect(ran).toEqual([]);
    expect(report).toMatchObject({ due: 1, skipped: 1, processed: 0 });
  });

  test("a user who already ran today is not run again after changing zone", async () => {
    const { store, ran, deps } = setup([user("u")]);
    await store.claim("u", TODAY, TEN_AM);
    await store.finish("u", TODAY, { status: "done" }, TEN_AM);
    // Same local date in the new zone (Lima is UTC-5: 08:00 on the same day).
    vi.spyOn(store, "candidates").mockResolvedValue([
      { id: "u", workStartTime: "07:00", timeZone: "America/Lima", language: "en", lastRunDate: TODAY },
    ]);

    await runScheduled(deps);

    expect(ran).toEqual([]);
  });

  test("a database error for one user does not stop the next", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, ran, deps } = setup([user("a", "08:00"), user("b")]);
    const finish = store.finish.bind(store);
    vi.spyOn(store, "finish").mockImplementation(async (userId, ...rest) => {
      if (userId === "a") throw new Error("db down");
      return finish(userId, ...rest);
    });

    const report = await runScheduled(deps);

    expect(ran).toEqual(["a", "b"]);
    expect(report).toMatchObject({ processed: 1, failed: 1 });
    expect(store.rows().find((r) => r.userId === "b")?.status).toBe("done");
  });

  test("a claim that fails with a database error does not stop the next", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, ran, deps } = setup([user("a", "08:00"), user("b")]);
    const claim = store.claim.bind(store);
    vi.spyOn(store, "claim").mockImplementation(async (userId, ...rest) => {
      if (userId === "a") throw new Error("db down");
      return claim(userId, ...rest);
    });

    const report = await runScheduled(deps);

    expect(ran).toEqual(["b"]);
    expect(report).toMatchObject({ processed: 1, failed: 1 });
  });

  test("logs a user whose stored time or zone is invalid", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { ran, deps } = setup([
      { ...user("bad-zone"), timeZone: "Mars/Base" },
      { ...user("bad-time"), workStartTime: "nine" },
      user("ok"),
    ]);

    await runScheduled(deps);

    expect(ran).toEqual(["ok"]);
    const logged = warn.mock.calls.map((call) => call.join(" "));
    expect(logged.some((line) => line.includes("[schedule]") && line.includes("bad-zone"))).toBe(true);
    expect(logged.some((line) => line.includes("[schedule]") && line.includes("bad-time"))).toBe(true);
  });
});
