import type { Language } from "@/lib/i18n/languages";
import { textsFor } from "@/lib/i18n/texts";
import { DEFAULT_FOLDERS, folderName } from "./folders";
import type { ProcessingResult } from "./process-inbox";

/**
 * Resumen de una corrida para mostrar en el panel, por ejemplo
 * "Sorted 3 emails: 1 Admin, 2 Newsletters & promotions".
 */
export function resultMessage(r: ProcessingResult, language: Language): string {
  const t = textsFor(language).processNow;
  if (r.processed === 0 && r.failed === 0) return t.nothingNew;
  if (r.processed === 0) return t.failed(r.failed);

  const parts = DEFAULT_FOLDERS.filter(({ key }) => r.byFolder[key]).map(
    ({ key }) => `${r.byFolder[key]} ${folderName(key, language)}`,
  );
  if (r.uncertain > 0) parts.push(t.uncertain(r.uncertain));

  const message = `${t.sortedCount(r.processed)}: ${parts.join(", ")}`;
  return r.failed > 0 ? `${message}. ${t.failed(r.failed)}` : message;
}
