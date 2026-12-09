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
 * Deja en la bandeja del usuario el resumen de los mails de una corrida y lo
 * guarda. `idioma` es el del PERFIL. Sin mails no hace nada (devuelve null).
 * Si el proveedor falla, el error se propaga y no se guarda nada.
 */
export async function deliverSummary(
  user: SummaryUser,
  language: Language,
  mails: RunMail[],
  { connector, store, now = () => new Date() }: SummaryDeps,
): Promise<string | null> {
  if (mails.length === 0) return null;

  // Con la etiqueta del último resumen: si cambió el idioma, se renombra esa
  // misma en vez de crear una segunda.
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
