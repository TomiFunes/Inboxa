import type { RunMail } from "@/lib/processing/process-inbox";
import type { SummaryContent, SummaryLine } from "./store";

/**
 * Splits the run's emails into the summary sections.
 * "Action required" and "To reply" are shown with any confidence:
 * those emails do not leave the inbox, and it is better to see too much than to miss something.
 */
export function buildSummaryContent(mails: RunMail[]): SummaryContent {
  const content: SummaryContent = {
    actionRequired: [],
    toReply: [],
    sorted: {},
    uncertain: [],
  };
  for (const mail of mails) {
    if (mail.folder === "action_required") {
      content.actionRequired.push(toStoredLine(mail));
    } else if (mail.folder === "to_reply") {
      content.toReply.push(toStoredLine(mail));
    } else if (mail.folder !== null && mail.confidence === "high") {
      content.sorted[mail.folder] = (content.sorted[mail.folder] ?? 0) + 1;
    } else {
      content.uncertain.push(toStoredLine(mail));
    }
  }
  return content;
}

function toStoredLine(mail: RunMail): SummaryLine {
  return {
    mailId: mail.mailId,
    sender: senderName(mail.sender),
    subject: mail.subject,
    ask: mail.ask,
    deadline: mail.deadline,
    folder: mail.folder,
    link: mail.link,
  };
}

/** `Ana López <ana@x.com>` → `Ana López`; without a name, the address. */
export function senderName(from: string): string {
  const withName = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from);
  if (!withName) return from.trim();
  return withName[1].trim() || withName[2].trim();
}

/** Local day ("YYYY-MM-DD") of an instant in the user's time zone. */
export function localDate(instant: Date, timeZone: string): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}
