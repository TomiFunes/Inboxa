import { afterEach } from "vitest";
import { getDb } from "@/lib/db";
import { GMAIL_SCOPE } from "@/lib/auth/scopes";
import { PrismaScheduledRunStore } from "./prisma-store";
import { scheduledRunStoreContract } from "./store-contract";

const db = getDb();
const users: string[] = [];

// Deleting the user, the cascade deletes their accounts and scheduled runs.
afterEach(async () => {
  await db.user.deleteMany({ where: { id: { in: users.splice(0) } } });
});

async function createTestUser(scope: string) {
  const user = await db.user.create({
    data: {
      email: `test-${crypto.randomUUID()}@inboxa.test`,
      name: "Ada Test",
      workStartTime: "09:00",
      accounts: {
        create: { providerId: "google", accountId: crypto.randomUUID(), scope },
      },
    },
  });
  users.push(user.id);
  return user.id;
}

scheduledRunStoreContract("Prisma", async () => ({
  store: new PrismaScheduledRunStore(db),
  connectedUserId: await createTestUser(`openid email profile ${GMAIL_SCOPE}`),
  disconnectedUserId: await createTestUser("openid email profile"),
}));
