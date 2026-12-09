import type { Language } from "@/lib/i18n/languages";
import {
  processInbox,
  type ProcessingDeps,
  type ProcessingResult,
} from "@/lib/processing/process-inbox";
import type { ProcessingStore } from "@/lib/processing/store";
import type { SummaryStore } from "./store";
import { deliverSummary, type SummaryUser } from "./deliver-summary";

export type RunResult = {
  processing: ProcessingResult;
  summary: "delivered" | "no-mails" | "failed";
};

/**
 * Una corrida completa: ordena la bandeja y deja el resumen. Lo usan el botón
 * "Procesar ahora" y, en la Fase 4, el worker programado.
 * Los errores al ordenar se propagan como siempre. Si falla solo el resumen,
 * la bandeja ya quedó ordenada: se avisa con `resumen: "failed"`, sin cortar.
 */
export async function processAndSummarize(
  user: SummaryUser,
  language: Language,
  deps: ProcessingDeps & { summaryStore: SummaryStore },
): Promise<RunResult> {
  const processing = await processInbox(user.id, language, {
    ...deps,
    store: withoutSummaries(deps.store, deps.summaryStore),
  });
  if (processing.mails.length === 0) return { processing, summary: "no-mails" };
  try {
    await deliverSummary(user, language, processing.mails, {
      connector: deps.connector,
      store: deps.summaryStore,
      now: deps.now,
    });
    return { processing, summary: "delivered" };
  } catch (error) {
    console.error("[resumen] no se pudo entregar", error);
    return { processing, summary: "failed" };
  }
}

/**
 * Los resúmenes que dejó Inboxa quedan en la bandeja de entrada: para el
 * orquestador cuentan como "ya procesados", así no se clasifican (ni se
 * mueven, ni generan un resumen del resumen).
 */
function withoutSummaries(
  store: ProcessingStore,
  summaries: SummaryStore,
): ProcessingStore {
  return {
    ensureFolders: (userId) => store.ensureFolders(userId),
    saveExternalId: (folderId, id) => store.saveExternalId(folderId, id),
    protectedThreads: (userId, threadIds) =>
      store.protectedThreads(userId, threadIds),
    saveProcessed: (userId, record) => store.saveProcessed(userId, record),
    alreadyProcessedIds: async (userId, mailIds) => {
      const [processed, inserted] = await Promise.all([
        store.alreadyProcessedIds(userId, mailIds),
        summaries.insertedMails(userId, mailIds),
      ]);
      return new Set([...processed, ...inserted]);
    },
  };
}
