// Shared battery: the same one runs against InMemorySummaryStore
// (store.test.ts) and against PrismaSummaryStore with the real database
// (prisma-store.int.test.ts). That way the in-memory double behaves like the database.
import { describe, expect, test } from "vitest";
import type { SummaryStore, SummaryContent } from "./store";

export type CreateSummaryStore = () => Promise<{
  store: SummaryStore;
  userId: string;
  /** Saves a ProcessedMail for the user, so it can be linked to a summary. */
  recordMail: (mailId: string) => Promise<void>;
  /** Summary a user's ProcessedMail was linked to (null if none). */
  summaryOfMail: (mailId: string) => Promise<string | null>;
}>;

const content = (ask: string): SummaryContent => ({
  actionRequired: [
    {
      mailId: "m1",
      sender: "Ana López",
      subject: "Presupuesto",
      ask,
      deadline: "viernes",
      folder: "action_required",
      link: "https://mail.test/h1",
    },
  ],
  toReply: [],
  sorted: { notifications: 2 },
  uncertain: [],
});

const data = (date: string, labelId: string, ask = "Aprobar") => ({
  date,
  content: content(ask),
  insertedMailId: `inserted-${labelId}-${date}`,
  labelId,
});

export function summaryStoreContract(name: string, create: CreateSummaryStore) {
  describe(`SummaryStore contract: ${name}`, () => {
    test("latestLabel is null with no summaries and the newest one's afterwards", async () => {
      const { store, userId } = await create();
      expect(await store.latestLabel(userId)).toBeNull();

      await store.save(userId, data("2026-12-07", "et-1"), []);
      await store.save(userId, data("2026-12-08", "et-2"), []);

      expect(await store.latestLabel(userId)).toBe("et-2");
    });

    test("save returns an id and latest brings it with date and content", async () => {
      const { store, userId } = await create();
      const id = await store.save(userId, data("2026-12-08", "et-1"), []);

      const [saved] = await store.latest(userId, 10);
      expect(saved.id).toBe(id);
      expect(saved.date).toBe("2026-12-08");
      expect(saved.content).toEqual(content("Aprobar"));
      expect(saved.createdAt).toBeInstanceOf(Date);
    });

    test("latest goes from newest to oldest and respects the count", async () => {
      const { store, userId } = await create();
      await store.save(userId, data("2026-12-06", "et", "uno"), []);
      await store.save(userId, data("2026-12-07", "et", "dos"), []);
      await store.save(userId, data("2026-12-08", "et", "tres"), []);

      const latest = await store.latest(userId, 2);
      expect(latest.map((r) => r.content.actionRequired[0].ask)).toEqual([
        "tres",
        "dos",
      ]);
    });

    test("latest does not see another user's summaries", async () => {
      const one = await create();
      const other = await create();
      await one.store.save(one.userId, data("2026-12-08", "et"), []);

      expect(await other.store.latest(other.userId, 10)).toEqual([]);
    });

    test("save links only the given emails of the user to the summary", async () => {
      const one = await create();
      const other = await create();
      for (const id of ["m1", "m2", "m3"]) await one.recordMail(id);
      await other.recordMail("m1");

      const id = await one.store.save(one.userId, data("2026-12-08", "et"), ["m1", "m2"]);

      expect(await one.summaryOfMail("m1")).toBe(id);
      expect(await one.summaryOfMail("m2")).toBe(id);
      expect(await one.summaryOfMail("m3")).toBeNull();
      // The same mailId of another user is not touched.
      expect(await other.summaryOfMail("m1")).toBeNull();
    });

    test("insertedMails recognizes the summary emails Inboxa left", async () => {
      const { store, userId } = await create();
      const other = await create();
      await store.save(userId, { ...data("2026-12-08", "et"), insertedMailId: "ins-1" }, []);

      expect(await store.insertedMails(userId, ["ins-1", "real-1"])).toEqual(
        new Set(["ins-1"]),
      );
      expect(await other.store.insertedMails(other.userId, ["ins-1"])).toEqual(new Set());
      expect(await store.insertedMails(userId, [])).toEqual(new Set());
    });
  });
}
