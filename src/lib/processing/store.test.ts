import { InMemoryProcessingStore } from "./store";
import { processingStoreContract } from "./store-contract";

processingStoreContract("en memoria", async () => ({
  store: new InMemoryProcessingStore(),
  userId: "usuario-1",
}));
