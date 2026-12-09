import { InMemorySummaryStore } from "./store";
import { summaryStoreContract } from "./store-contract";

// Un almacén compartido y usuarios distintos: así los tests de aislamiento
// entre usuarios prueban algo de verdad.
const shared = new InMemorySummaryStore();
let users = 0;

summaryStoreContract("memoria", async () => {
  const userId = `usuario-${++users}`;
  return {
    store: shared,
    userId,
    // En memoria no hay tabla de mails procesados: cualquier mailId se acepta.
    recordMail: async () => {},
    summaryOfMail: async (mailId) => shared.summaryOf(userId, mailId),
  };
});
