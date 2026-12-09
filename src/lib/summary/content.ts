import type { RunMail } from "@/lib/processing/process-inbox";
import type { SummaryContent, SummaryLine } from "./store";

/**
 * Reparte los mails de la corrida en las secciones del resumen.
 * "Requiere acción" y "Por responder" se muestran con cualquier confianza:
 * esos mails no salen de la bandeja, y es mejor ver de más que perderse algo.
 */
export function buildSummaryContent(mails: RunMail[]): SummaryContent {
  const content: SummaryContent = {
    actionRequired: [],
    toReply: [],
    sorted: {},
    uncertain: [],
  };
  for (const mail of mails) {
    if (mail.folder === "requiere_accion") {
      content.actionRequired.push(toStoredLine(mail));
    } else if (mail.folder === "por_responder") {
      content.toReply.push(toStoredLine(mail));
    } else if (mail.folder !== null && mail.confidence === "alta") {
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

/** `Ana López <ana@x.com>` → `Ana López`; sin nombre, la dirección. */
export function senderName(from: string): string {
  const withName = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from);
  if (!withName) return from.trim();
  return withName[1].trim() || withName[2].trim();
}

/** Día local ("YYYY-MM-DD") de un instante en la zona horaria del usuario. */
export function localDate(instant: Date, timeZone: string): string {
  // en-CA formatea las fechas como YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}
