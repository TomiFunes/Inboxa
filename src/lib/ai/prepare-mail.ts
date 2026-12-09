import type { Mail } from "@/lib/mail/types";

/** All the AI sees of an email: no snippet, folders or IDs. */
export type AiMail = { from: string; subject: string; date: Date; body: string };

/**
 * Cap on the body sent to the AI. Classifying does not need the whole email
 * and every character costs tokens.
 */
export const MAX_BODY_LENGTH = 4000;

const NO_TEXT = "(sin texto)";
const TRUNCATED_MARK = "\n[…recortado]";

/**
 * Lines where the quoted previous message or the signature starts: from there on,
 * everything is dropped. Each one is tested against a single line.
 */
const CUT_MARKERS: RegExp[] = [
  // "El lun, 1 dic 2026 a las 10:00, Ana <a@x.com> escribió:"
  /^El .+ escribió:\s*$/,
  // "On Mon, Dec 1, 2026 at 10:00 AM Ana <a@x.com> wrote:"
  /^On .+ wrote:\s*$/,
  // "-----Original Message-----" (Outlook) or "-----Mensaje original-----"
  /^-{2,}\s*(Original Message|Mensaje original)\s*-{2,}\s*$/i,
  // "-- " (standard signature: two dashes and a space, alone on the line)
  /^-- ?$/,
];

// Outlook reply header: "De: Ana <a@x.com>" and below it
// "Enviado: lunes, 1 de diciembre de 2026 10:00" (or "From:" / "Sent:").
const FROM_HEADER = /^(De|From):\s/;
const SENT_HEADER = /^(Enviado|Sent):\s/;

// "> Hola" (quoted line)
const QUOTED_LINE = /^\s*>/;

/** Keeps only what the sender wrote in this email, with a length cap. */
export function prepareMail(mail: Mail): AiMail {
  return {
    from: mail.from,
    subject: mail.subject,
    date: mail.date,
    body: truncate(withoutQuotes(upToFirstCut(mail.bodyText)).trim()),
  };
}

function upToFirstCut(text: string): string {
  const lines = text.split(/\r?\n/);
  const cut = lines.findIndex(
    (line, i) =>
      CUT_MARKERS.some((marker) => marker.test(line)) ||
      (FROM_HEADER.test(line) && SENT_HEADER.test(lines[i + 1] ?? "")),
  );
  return (cut === -1 ? lines : lines.slice(0, cut)).join("\n");
}

function withoutQuotes(text: string): string {
  return text
    .split("\n")
    .filter((line) => !QUOTED_LINE.test(line))
    .join("\n");
}

function truncate(text: string): string {
  if (text === "") return NO_TEXT;
  if (text.length <= MAX_BODY_LENGTH) return text;
  return text.slice(0, MAX_BODY_LENGTH) + TRUNCATED_MARK;
}
