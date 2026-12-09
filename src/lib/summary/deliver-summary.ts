import type { MailConnector } from "@/lib/mail/types";
import type { Language } from "@/lib/i18n/languages";
import type { RunMail } from "@/lib/processing/process-inbox";
import type { SummaryStore } from "./store";
import { buildSummary, summariesLabelName } from "./build-summary";
import { buildSummaryContent, localDate } from "./content";

export type SummaryDeps = {
  connector: MailConnector;
  store: SummaryStore;
  now?: () => Date;
};

export type SummaryUser = { id: string; timeZone: string };

/**
 * Leaves the summary of a run's emails in the user's inbox and
 * saves it. `language` is the PROFILE's. With no emails it does nothing (returns null).
 * If the provider fails, the error propagates and nothing is saved.
 */
export async function deliverSummary(
  user: SummaryUser,
  language: Language,
  mails: RunMail[],
  { connector, store, now = () => new Date() }: SummaryDeps,
): Promise<string | null> {
  if (mails.length === 0) return null;

  // With the label of the latest summary: if the language changed, that same one
  // is renamed instead of creating a second one.
  const label = await connector.ensureFolder({
    id: await store.latestLabel(user.id),
    name: summariesLabelName(language),
  });
  const date = localDate(now(), user.timeZone);
  const content = buildSummaryContent(mails);
  const insertedMailId = await connector.insertIntoInbox({
    ...buildSummary(content, language, date),
    folderId: label.id,
  });
  return store.save(
    user.id,
    { date, content, insertedMailId, labelId: label.id },
    mails.map((m) => m.mailId),
  );
}
