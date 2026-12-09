import "server-only";
import { getMailConnector } from "@/lib/mail/connector";
import { ClaudeClassifier } from "@/lib/ai/claude-classifier";
import type { Language } from "@/lib/i18n/languages";
import { PrismaSenderStore } from "@/lib/senders/prisma-store";
import { PrismaSummaryStore } from "@/lib/summary/prisma-store";
import type { SummaryUser } from "@/lib/summary/deliver-summary";
import { processAndSummarize, type RunResult } from "@/lib/summary/process-and-summarize";
import { PrismaProcessingStore } from "./prisma-store";

/**
 * Ordena la bandeja y deja el resumen, con las dependencias reales (Gmail,
 * Claude, la base). `idioma` es el del perfil. Devuelve null si el usuario no
 * conectó su correo.
 */
export async function processUserInbox(
  user: SummaryUser,
  language: Language,
): Promise<RunResult | null> {
  const connector = await getMailConnector(user.id);
  if (!connector) return null;
  return processAndSummarize(user, language, {
    connector,
    classifier: new ClaudeClassifier(),
    store: new PrismaProcessingStore(),
    summaryStore: new PrismaSummaryStore(),
    senders: new PrismaSenderStore(),
  });
}
