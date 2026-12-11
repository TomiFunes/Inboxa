import { InMemoryScheduledRunStore } from "./store";
import { scheduledRunStoreContract } from "./store-contract";

scheduledRunStoreContract("in memory", async () => {
  const base = { workStartTime: "09:00", timeZone: "America/Argentina/Buenos_Aires", language: "en" };
  return {
    store: new InMemoryScheduledRunStore({
      users: [
        { id: "connected", gmailConnected: true, ...base },
        { id: "disconnected", gmailConnected: false, ...base },
      ],
    }),
    connectedUserId: "connected",
    disconnectedUserId: "disconnected",
  };
});
