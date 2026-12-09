// Shared test battery: the same one runs against InMemoryProcessingStore
// (store.test.ts) and against PrismaProcessingStore with the real database
// (prisma-store.int.test.ts). If both pass, the in-memory double the
// orchestrator tests use behaves like the database.
import { describe, expect, test } from "vitest";
import type { ProcessingStore, ProcessedRecord } from "./store";

export type CreateProcessingStore = () => Promise<{
  store: ProcessingStore;
  userId: string;
}>;

const record = (
  mailId: string,
  threadId: string,
  folderId: string | null,
): ProcessedRecord => ({
  mailId,
  threadId,
  folderId,
  confidence: "high",
  ask: "",
  deadline: null,
  moved: false,
  sender: "Ana <ana@empresa.com>",
  subject: `Asunto ${mailId}`,
  receivedAt: new Date("2026-12-07T08:00:00Z"),
});

export function processingStoreContract(name: string, create: CreateProcessingStore) {
  describe(`ProcessingStore contract: ${name}`, () => {
    test("ensureFolders creates the 7 and is idempotent", async () => {
      const { store, userId } = await create();
      const first = await store.ensureFolders(userId);
      const second = await store.ensureFolders(userId);

      expect(first.map((c) => c.key)).toEqual([
        "action_required",
        "to_reply",
        "fyi",
        "admin",
        "notifications",
        "newsletters",
        "personal",
      ]);
      expect(second.map((c) => c.id)).toEqual(first.map((c) => c.id));
      expect(first[0]).toMatchObject({ staysInInbox: true, externalId: null });
      expect(first[3].description).toContain("facturas");
    });

    test("alreadyProcessedIds returns only the saved ones", async () => {
      const { store, userId } = await create();
      await store.saveProcessed(userId, record("m1", "h1", null));

      expect(await store.alreadyProcessedIds(userId, ["m1", "m2"])).toEqual(
        new Set(["m1"]),
      );
      expect(await store.alreadyProcessedIds(userId, [])).toEqual(new Set());
    });

    test("saveProcessed twice for the same email neither fails nor duplicates", async () => {
      const { store, userId } = await create();
      await store.saveProcessed(userId, record("m1", "h1", null));
      await store.saveProcessed(userId, record("m1", "h1", null));

      expect(await store.alreadyProcessedIds(userId, ["m1"])).toEqual(new Set(["m1"]));
    });

    test("protectedThreads: threads that went through a folder that stays in the inbox", async () => {
      const { store, userId } = await create();
      const folders = await store.ensureFolders(userId);
      const id = (key: string) => folders.find((c) => c.key === key)!.id;
      await store.saveProcessed(userId, record("m1", "h1", id("action_required")));
      await store.saveProcessed(userId, record("m2", "h2", id("fyi")));
      await store.saveProcessed(userId, record("m3", "h3", null));
      await store.saveProcessed(userId, record("m5", "h5", id("personal")));

      expect(
        await store.protectedThreads(userId, ["h1", "h2", "h3", "h4", "h5"]),
      ).toEqual(new Set(["h1", "h5"]));
    });

    test("saveExternalId shows up in the next ensureFolders", async () => {
      const { store, userId } = await create();
      const [first] = await store.ensureFolders(userId);
      await store.saveExternalId(first.id, "Label_1");

      const [again] = await store.ensureFolders(userId);
      expect(again.externalId).toBe("Label_1");
    });
  });
}
