// Shared battery: the same one runs against InMemorySenderStore
// (store.test.ts) and against PrismaSenderStore with the real database
// (prisma-store.int.test.ts). That way the in-memory double behaves like the database.
import { describe, expect, test } from "vitest";
import type { SenderStore } from "./store";

export type CreateSenderStore = (options?: { limit?: number }) => Promise<{
  store: SenderStore;
  userId: string;
  otherUserId: string;
}>;

export function senderStoreContract(name: string, create: CreateSenderStore) {
  describe(`SenderStore contract: ${name}`, () => {
    test("with no senders, the list is empty", async () => {
      const { store, userId } = await create();
      expect(await store.list(userId)).toEqual([]);
    });

    test("adds and lists sorted by email", async () => {
      const { store, userId } = await create();
      expect(await store.add(userId, "zoe@x.com")).toBe("added");
      expect(await store.add(userId, "ana@x.com")).toBe("added");
      expect((await store.list(userId)).map((r) => r.email)).toEqual([
        "ana@x.com",
        "zoe@x.com",
      ]);
    });

    test("a repeated one is not duplicated", async () => {
      const { store, userId } = await create();
      await store.add(userId, "ana@x.com");
      expect(await store.add(userId, "ana@x.com")).toBe("already-added");
      expect(await store.list(userId)).toHaveLength(1);
    });

    test("two identical adds at once leave a single row and neither fails", async () => {
      const { store, userId } = await create();
      const results = await Promise.all([
        store.add(userId, "ana@x.com"),
        store.add(userId, "ana@x.com"),
      ]);
      expect(results.sort()).toEqual(["added", "already-added"]);
      expect(await store.list(userId)).toHaveLength(1);
    });

    test("respects the limit", async () => {
      const { store, userId } = await create({ limit: 2 });
      await store.add(userId, "a@x.com");
      await store.add(userId, "b@x.com");
      expect(await store.add(userId, "c@x.com")).toBe("limit");
      // One that was already there does not hit the limit.
      expect(await store.add(userId, "a@x.com")).toBe("already-added");
      expect(await store.list(userId)).toHaveLength(2);
    });

    test("remove deletes only the user's own", async () => {
      const { store, userId, otherUserId } = await create();
      await store.add(userId, "ana@x.com");
      await store.add(otherUserId, "ana@x.com");
      const [mine] = await store.list(userId);
      const [theirs] = await store.list(otherUserId);

      await store.remove(userId, theirs.id);
      expect(await store.list(otherUserId)).toHaveLength(1);

      await store.remove(userId, mine.id);
      expect(await store.list(userId)).toEqual([]);
    });

    test("each user sees only their own", async () => {
      const { store, userId, otherUserId } = await create();
      await store.add(userId, "ana@x.com");
      expect(await store.list(otherUserId)).toEqual([]);
    });
  });
}
