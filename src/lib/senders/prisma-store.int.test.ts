import { afterEach } from "vitest";
import { getDb } from "@/lib/db";
import { PrismaSenderStore } from "./prisma-store";
import { senderStoreContract } from "./store-contract";

const db = getDb();
const users: string[] = [];

// Al borrar el usuario, la cascada borra sus remitentes.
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

senderStoreContract("Prisma", async (options) => ({
  store: new PrismaSenderStore(db, options),
  userId: await createTestUser(),
  otherUserId: await createTestUser(),
}));
