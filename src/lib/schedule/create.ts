import "server-only";
import { DEFAULT_LANGUAGE, parseLanguage } from "@/lib/i18n/languages";
import { processUserInbox } from "@/lib/processing/create";
import { PrismaScheduledRunStore } from "./prisma-store";
import { runScheduled, type ScheduleReport } from "./run-scheduled";

/**
 * A scheduler tick with the real dependencies (database, Gmail, Claude). Each
 * user runs in their PROFILE language: it is what Inboxa writes in their Gmail.
 */
export function runScheduledNow(): Promise<ScheduleReport> {
  return runScheduled({
    store: new PrismaScheduledRunStore(),
    clock: () => new Date(),
    runUser: (user) =>
      processUserInbox(
        { id: user.id, timeZone: user.timeZone },
        parseLanguage(user.language) ?? DEFAULT_LANGUAGE,
      ),
  });
}
