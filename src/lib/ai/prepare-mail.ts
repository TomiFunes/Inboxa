import type { Mail } from "@/lib/mail/types";

/** Lo único que la IA ve de un mail: sin extracto, carpetas ni IDs. */
export type AiMail = { from: string; subject: string; date: Date; body: string };

/**
 * Tope del cuerpo que se manda a la IA. Clasificar no necesita el mail entero
 * y cada carácter cuesta tokens.
 */
export const MAX_BODY_LENGTH = 4000;

const NO_TEXT = "(sin texto)";
const TRUNCATED_MARK = "\n[…recortado]";

/**
 * Líneas donde empieza el mensaje anterior citado o la firma: desde ahí, todo
 * se descarta. Cada una se prueba contra una línea sola.
 */
const CUT_MARKERS: RegExp[] = [
  // "El lun, 1 dic 2026 a las 10:00, Ana <a@x.com> escribió:"
  /^El .+ escribió:\s*$/,
  // "On Mon, Dec 1, 2026 at 10:00 AM Ana <a@x.com> wrote:"
  /^On .+ wrote:\s*$/,
  // "-----Original Message-----" (Outlook) o "-----Mensaje original-----"
  /^-{2,}\s*(Original Message|Mensaje original)\s*-{2,}\s*$/i,
  // "-- " (firma estándar: dos guiones y un espacio, solos en la línea)
  /^-- ?$/,
];

// Encabezado de Outlook al responder: "De: Ana <a@x.com>" y abajo
// "Enviado: lunes, 1 de diciembre de 2026 10:00" (o "From:" / "Sent:").
const FROM_HEADER = /^(De|From):\s/;
const SENT_HEADER = /^(Enviado|Sent):\s/;

// "> Hola" (línea citada)
const QUOTED_LINE = /^\s*>/;

/** Deja solo lo que el remitente escribió en este mail, con un tope de largo. */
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
