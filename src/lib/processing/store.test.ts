import { InMemoryProcessingStore } from "./store";
import { processingStoreContract } from "./store-contract";

processingStoreContract("in memory", async () => ({
  store: new InMemoryProcessingStore(),
  userId: "usuario-1",
}));
