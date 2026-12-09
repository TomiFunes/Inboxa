import { InMemorySenderStore } from "./store";
import { senderStoreContract } from "./store-contract";

senderStoreContract("en memoria", async (options) => ({
  store: new InMemorySenderStore(options),
  userId: "usuario-1",
  otherUserId: "usuario-2",
}));
