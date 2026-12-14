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
 * A full run: sorts the inbox and leaves the summary. Used by the
 * "Process now" button and, in Phase 4, by the scheduled worker.
 * Errors while sorting propagate as usual. If only the summary fails,
 * the inbox is already sorted: it is reported with `summary: "failed"`, without stopping.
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
    console.error("[summary] could not be delivered", error);
    return { processing, summary: "failed" };
  }
}

/**
 * The summaries Inboxa left stay in the inbox: for the
 * orchestrator they count as "already processed", so they are not classified (nor
 * moved, nor do they produce a summary of the summary).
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
    folderSettings: (userId) => store.folderSettings(userId),
    saveFolderSettings: (userId, settings) => store.saveFolderSettings(userId, settings),
    alreadyProcessedIds: async (userId, mailIds) => {
      const [processed, inserted] = await Promise.all([
        store.alreadyProcessedIds(userId, mailIds),
        summaries.insertedMails(userId, mailIds),
      ]);
      return new Set([...processed, ...inserted]);
    },
  };
}
