import { InMemorySummaryStore } from "./store";
import { summaryStoreContract } from "./store-contract";

// One shared store and different users: that way the isolation tests
// between users really test something.
const shared = new InMemorySummaryStore();
let users = 0;

summaryStoreContract("in memory", async () => {
  const userId = `usuario-${++users}`;
  return {
    store: shared,
    userId,
    // In memory there is no processed emails table: any mailId is accepted.
    recordMail: async () => {},
    summaryOfMail: async (mailId) => shared.summaryOf(userId, mailId),
  };
});
