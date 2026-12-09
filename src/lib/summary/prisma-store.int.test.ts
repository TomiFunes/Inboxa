import { afterEach, expect, test } from "vitest";
import { getDb } from "@/lib/db";
import { PrismaSummaryStore } from "./prisma-store";
import { summaryStoreContract } from "./store-contract";

const db = getDb();
const users: string[] = [];

// Al borrar el usuario, la cascada borra sus resúmenes y mails procesados.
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

const recordMail = (userId: string) => async (mailId: string) => {
  await db.processedMail.create({
    data: {
      userId,
      mailId,
      threadId: `hilo-${mailId}`,
      confidence: "high",
      ask: "",
      moved: false,
      sender: "Ana <ana@empresa.com>",
      subject: "Hola",
      receivedAt: new Date("2026-12-08T08:00:00Z"),
    },
  });
};

summaryStoreContract("Prisma", async () => {
  const userId = await createTestUser();
  return {
    store: new PrismaSummaryStore(db),
    userId,
    recordMail: recordMail(userId),
    summaryOfMail: async (mailId) =>
      (
        await db.processedMail.findUniqueOrThrow({
          where: { userId_mailId: { userId, mailId } },
          select: { summaryId: true },
        })
      ).summaryId,
  };
});

test("guardar pone resumen_id a los mails procesados de la corrida", async () => {
  const userId = await createTestUser();
  await recordMail(userId)("m1");
  await recordMail(userId)("m2");
  await recordMail(userId)("m3");

  const id = await new PrismaSummaryStore(db).save(
    userId,
    {
      date: "2026-12-08",
      content: { actionRequired: [], toReply: [], sorted: {}, uncertain: [] },
      insertedMailId: "ins-1",
      labelId: "et-1",
    },
    ["m1", "m2"],
  );

  const mails = await db.processedMail.findMany({
    where: { userId },
    orderBy: { mailId: "asc" },
    select: { mailId: true, summaryId: true },
  });
  expect(mails).toEqual([
    { mailId: "m1", summaryId: id },
    { mailId: "m2", summaryId: id },
    { mailId: "m3", summaryId: null },
  ]);
});
