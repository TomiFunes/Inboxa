"use server";

import { refresh } from "next/cache";
import { verifySession } from "@/lib/auth/session";
import { MailConnectionError } from "@/lib/mail/types";
import { AiConfigurationError } from "@/lib/ai/classifier";
import { DEFAULT_LANGUAGE, parseLanguage } from "@/lib/i18n/languages";
import { getLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { processUserInbox } from "@/lib/processing/create";
import { resultMessage } from "@/lib/processing/result-message";
import { PrismaScheduledRunStore } from "@/lib/schedule/prisma-store";
import { localDate } from "@/lib/summary/content";

export type ProcessingState =
  | { status: "ok"; message: string }
  | { status: "reconnect" }
  | { status: "error"; message: string };

/** "Process now" button: classifies and sorts the user's inbox. */
export async function processNow(): Promise<ProcessingState> {
  const { user } = await verifySession();
  // Two different languages, on purpose: the Gmail labels follow the
  // PROFILE (the user also sees them when Inboxa runs without them), and the
  // reply message follows the INTERFACE they are looking at now.
  const profileLanguage = parseLanguage(user.language) ?? DEFAULT_LANGUAGE;
  const uiLanguage = await getLanguage();
  const texts = textsFor(uiLanguage).processNow;

  try {
    const run = await processUserInbox(
      { id: user.id, timeZone: user.timeZone },
      profileLanguage,
    );
    if (!run) return { status: "reconnect" };
    await resolveTodaysFailedRun(user.id, user.timeZone);
    // Renders the panel again: the list must not show what was moved,
    // and the new summary has to appear.
    refresh();
    const message = resultMessage(run.processing, uiLanguage);
    // If only the summary failed, the inbox is sorted: it is a notice, not an error.
    return {
      status: "ok",
      message:
        run.summary === "failed"
          ? `${message}. ${textsFor(uiLanguage).summary.couldNotDeliver}`
          : message,
    };
  } catch (error) {
    if (error instanceof MailConnectionError) return { status: "reconnect" };
    // The details (which variable is missing, what the API answered) go only to the
    // server log: the user needs to know what happened, not the internal message.
    console.error("[processing] could not process the inbox", error);
    if (error instanceof AiConfigurationError) {
      return { status: "error", message: texts.configError };
    }
    return { status: "error", message: texts.genericError };
  }
}

/**
 * A manual run made up for today's failed automatic run: the panel stops
 * showing the notice. Its own failure only goes to the log: the user's run worked.
 */
async function resolveTodaysFailedRun(userId: string, timeZone: string) {
  try {
    const now = new Date();
    await new PrismaScheduledRunStore().resolveToday(userId, localDate(now, timeZone), now);
  } catch (error) {
    console.error("[schedule] could not resolve today's failed run for user", userId, error);
  }
}
