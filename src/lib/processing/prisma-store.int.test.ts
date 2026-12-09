import { afterEach, expect, test } from "vitest";
import { getDb } from "@/lib/db";
import { PrismaProcessingStore } from "./prisma-store";
import { processingStoreContract } from "./store-contract";

const db = getDb();
const users: string[] = [];

// Deleting the user, the cascade deletes their folders and processed emails.
afterEach(async () => {
  await db.user.deleteMany({ where: { id: { in: users.splice(0) } } });
});

processingStoreContract("Prisma", async () => {
  const user = await db.user.create({
    data: { email: `test-${crypto.randomUUID()}@inboxa.test`, name: "Ada Test" },
  });
  users.push(user.id);
  return { store: new PrismaProcessingStore(db), userId: user.id };
});

// A database that still has the keys from before the English rename must stop
// before writing anything: otherwise ensureFolders would create the 7 new keys
// next to the old ones, and Gmail would end up with duplicate labels.
test("refuses folder rows with unknown keys", async () => {
  const user = await db.user.create({
    data: { email: `test-${crypto.randomUUID()}@inboxa.test`, name: "Ada Test" },
  });
  users.push(user.id);
  await db.folder.create({ data: { userId: user.id, key: "requiere_accion", position: 1 } });

  await expect(new PrismaProcessingStore(db).ensureFolders(user.id)).rejects.toThrow(
    /npx prisma migrate deploy/,
  );
  expect(await db.folder.count({ where: { userId: user.id } })).toBe(1);
});
