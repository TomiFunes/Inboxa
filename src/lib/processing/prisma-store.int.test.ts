import { afterEach } from "vitest";
import { getDb } from "@/lib/db";
import { PrismaProcessingStore } from "./prisma-store";
import { processingStoreContract } from "./store-contract";

const db = getDb();
const users: string[] = [];

// Al borrar el usuario, la cascada borra sus carpetas y mails procesados.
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
