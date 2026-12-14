import { afterEach, describe, expect, test } from "vitest";
import { getDb } from "@/lib/db";
import { PrismaProcessingStore } from "@/lib/processing/prisma-store";
import { HISTORY_PAGE_SIZE, historyPage } from "./queries";

const db = getDb();
const users: string[] = [];
const now = new Date("2026-12-14T12:00:00Z");

afterEach(async () => {
  await db.user.deleteMany({ where: { id: { in: users.splice(0) } } });
});

async function createTestUser() {
  const user = await db.user.create({
    data: { email: `test-${crypto.randomUUID()}@inboxa.test`, name: "Ada Test" },
  });
  users.push(user.id);
  return user.id;
}

/** Saves emails in order: the last one saved is the newest (ids are uuid v7). */
async function save(
  userId: string,
  mails: { id: string; folder?: string | null; daysAgo?: number }[],
) {
  const folders = await new PrismaProcessingStore(db).ensureFolders(userId);
  for (const m of mails) {
    const folder = m.folder === undefined ? "fyi" : m.folder;
    await db.processedMail.create({
      data: {
        userId,
        mailId: m.id,
        threadId: `h-${m.id}`,
        folderId: folder ? folders.find((c) => c.key === folder)!.id : null,
        confidence: "high",
        ask: "",
        moved: false,
        sender: "Ana <ana@empresa.com>",
        subject: m.id,
        receivedAt: now,
        processedAt: new Date(now.getTime() - (m.daysAgo ?? 0) * 86_400_000),
        link: `https://mail.test/${m.id}`,
      },
    });
  }
}

describe("historyPage", () => {
  test("newest first, with the folder key and the link", async () => {
    const userId = await createTestUser();
    await save(userId, [{ id: "a" }, { id: "b", folder: "newsletters" }]);

    const page = await historyPage(userId, { filter: null, before: null, now });
    expect(page.entries.map((e) => e.subject)).toEqual(["b", "a"]);
    expect(page.entries[0]).toMatchObject({ folder: "newsletters", link: "https://mail.test/b" });
    expect(page.nextCursor).toBeNull();
  });

  test("filters by folder, and none means without a folder", async () => {
    const userId = await createTestUser();
    await save(userId, [{ id: "a" }, { id: "b", folder: "newsletters" }, { id: "c", folder: null }]);

    const byKey = await historyPage(userId, { filter: "newsletters", before: null, now });
    expect(byKey.entries.map((e) => e.subject)).toEqual(["b"]);
    const none = await historyPage(userId, { filter: "none", before: null, now });
    expect(none.entries.map((e) => e.subject)).toEqual(["c"]);
    expect(none.entries[0].folder).toBeNull();
  });

  test("leaves out what is older than 30 days", async () => {
    const userId = await createTestUser();
    await save(userId, [{ id: "old", daysAgo: 31 }, { id: "recent", daysAgo: 29 }]);

    const page = await historyPage(userId, { filter: null, before: null, now });
    expect(page.entries.map((e) => e.subject)).toEqual(["recent"]);
  });

  test("pages of 50 with a cursor", async () => {
    const userId = await createTestUser();
    await save(userId, Array.from({ length: HISTORY_PAGE_SIZE + 1 }, (_, i) => ({ id: `m${i}` })));

    const first = await historyPage(userId, { filter: null, before: null, now });
    expect(first.entries).toHaveLength(HISTORY_PAGE_SIZE);
    expect(first.nextCursor).toBe(first.entries.at(-1)!.id);

    const second = await historyPage(userId, { filter: null, before: first.nextCursor, now });
    expect(second.entries.map((e) => e.subject)).toEqual(["m0"]);
    expect(second.nextCursor).toBeNull();
  });

  test("a cursor that is not an id, or belongs to someone else, never shows another user's emails", async () => {
    const userId = await createTestUser();
    const otherId = await createTestUser();
    await save(userId, [{ id: "mine" }]);
    await save(otherId, [{ id: "theirs" }]);
    const theirs = await historyPage(otherId, { filter: null, before: null, now });

    const garbage = await historyPage(userId, { filter: null, before: "garbage", now });
    expect(garbage.entries.map((e) => e.subject)).toEqual(["mine"]);
    const foreign = await historyPage(userId, { filter: null, before: theirs.entries[0].id, now });
    expect(foreign.entries.every((e) => e.subject === "mine")).toBe(true);
  });
});
