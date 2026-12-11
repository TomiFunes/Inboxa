// Shared battery: the same one runs against InMemoryScheduledRunStore
// (store.test.ts) and against PrismaScheduledRunStore with the real database
// (prisma-store.int.test.ts). That way the in-memory double behaves like the database.
import { describe, expect, test } from "vitest";
import type { ScheduledRunStore } from "./store";

export type CreateScheduledRunStore = () => Promise<{
  store: ScheduledRunStore;
  /** Has Gmail connected; starts with workStartTime "09:00" and no runs. */
  connectedUserId: string;
  /** Signed in with Google but never connected Gmail. */
  disconnectedUserId: string;
}>;

const NOW = new Date("2026-12-11T11:30:00Z");
const LATER = new Date("2026-12-11T11:40:00Z");
const RESOLVED = new Date("2026-12-11T12:05:00Z");

export function scheduledRunStoreContract(name: string, create: CreateScheduledRunStore) {
  describe(`ScheduledRunStore contract: ${name}`, () => {
    test("candidates lists only Gmail-connected users, with lastRunDate null at first", async () => {
      const { store, connectedUserId, disconnectedUserId } = await create();
      const ids = (await store.candidates()).map((c) => c.id);
      expect(ids).toContain(connectedUserId);
      expect(ids).not.toContain(disconnectedUserId);
      const mine = (await store.candidates()).find((c) => c.id === connectedUserId);
      expect(mine).toMatchObject({ workStartTime: "09:00", lastRunDate: null });
    });

    test("claim succeeds once per user and date", async () => {
      const { store, connectedUserId } = await create();
      expect(await store.claim(connectedUserId, "2026-12-11", NOW)).toBe(true);
      expect(await store.claim(connectedUserId, "2026-12-11", LATER)).toBe(false);
      expect(await store.claim(connectedUserId, "2026-12-12", LATER)).toBe(true);
    });

    test("runOn is null without a run and returns only that day's row", async () => {
      const { store, connectedUserId } = await create();
      expect(await store.runOn(connectedUserId, "2026-12-11")).toBeNull();
      await store.claim(connectedUserId, "2026-12-11", NOW);
      expect(await store.runOn(connectedUserId, "2026-12-11")).toEqual({
        status: "running",
        failureKind: null,
        startedAt: NOW,
        finishedAt: null,
      });
      // Yesterday's row is never today's.
      expect(await store.runOn(connectedUserId, "2026-12-10")).toBeNull();
    });

    test("candidates reports the latest run date", async () => {
      const { store, connectedUserId } = await create();
      await store.claim(connectedUserId, "2026-12-10", NOW);
      await store.claim(connectedUserId, "2026-12-11", NOW);
      const mine = (await store.candidates()).find((c) => c.id === connectedUserId);
      expect(mine?.lastRunDate).toBe("2026-12-11");
    });

    test("finish records done and failed with its kind", async () => {
      const { store, connectedUserId } = await create();
      await store.claim(connectedUserId, "2026-12-10", NOW);
      await store.finish(connectedUserId, "2026-12-10", { status: "done" }, LATER);
      expect(await store.runOn(connectedUserId, "2026-12-10")).toMatchObject({
        status: "done",
        failureKind: null,
        finishedAt: LATER,
      });

      await store.claim(connectedUserId, "2026-12-11", NOW);
      await store.finish(
        connectedUserId,
        "2026-12-11",
        { status: "failed", failureKind: "config" },
        LATER,
      );
      expect(await store.runOn(connectedUserId, "2026-12-11")).toMatchObject({
        status: "failed",
        failureKind: "config",
      });
    });

    test("failStuck fails only running rows started before the cut", async () => {
      const { store, connectedUserId } = await create();
      await store.claim(connectedUserId, "2026-12-09", new Date("2026-12-09T11:00:00Z"));
      await store.claim(connectedUserId, "2026-12-10", new Date("2026-12-10T11:00:00Z"));
      await store.finish(connectedUserId, "2026-12-10", { status: "done" }, LATER);
      await store.claim(connectedUserId, "2026-12-11", NOW);

      const cut = new Date("2026-12-11T11:00:00Z");
      expect(await store.failStuck(cut, LATER)).toBe(1);
      expect(await store.runOn(connectedUserId, "2026-12-09")).toMatchObject({
        status: "failed",
        failureKind: "generic",
      });
      expect((await store.runOn(connectedUserId, "2026-12-10"))?.status).toBe("done");
      // Started after the cut: still running, not failed.
      expect((await store.runOn(connectedUserId, "2026-12-11"))?.status).toBe("running");
    });

    test("resolveToday turns today's failed run into done at `now` and leaves other days alone", async () => {
      const { store, connectedUserId } = await create();
      const failed = { status: "failed", failureKind: "generic" } as const;
      for (const date of ["2026-12-10", "2026-12-11"]) {
        await store.claim(connectedUserId, date, NOW);
        await store.finish(connectedUserId, date, failed, LATER);
      }
      await store.resolveToday(connectedUserId, "2026-12-11", RESOLVED);
      expect(await store.runOn(connectedUserId, "2026-12-11")).toMatchObject({
        status: "done",
        failureKind: null,
        finishedAt: RESOLVED,
      });
      expect(await store.runOn(connectedUserId, "2026-12-10")).toMatchObject({
        status: "failed",
        failureKind: "generic",
        finishedAt: LATER,
      });
    });
  });
}
