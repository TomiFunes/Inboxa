// Arma un mail en formato MIME (RFC 5322 / 2045), que es lo que pide Gmail
// para insertar un mensaje. Funciones puras: se testean sin red.

const LINE_END = "\r\n";
const MAX_LINE_LENGTH = 76;

/** Asunto apto para un encabezado: si no es ASCII, va como "encoded word" (RFC 2047). */
export function encodeSubject(subject: string): string {
  if (/^[\x20-\x7e]*$/.test(subject)) return subject;
  return `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
}

/** Texto en base64, cortado en líneas de 76 caracteres como pide MIME. */
function toBase64(text: string): string {
  const base64 = Buffer.from(text, "utf8").toString("base64");
  const lines: string[] = [];
  for (let i = 0; i < base64.length; i += MAX_LINE_LENGTH) {
    lines.push(base64.slice(i, i + MAX_LINE_LENGTH));
  }
  return lines.join(LINE_END);
}

/**
 * Mail con versión en texto plano y en HTML (multipart/alternative): cada
 * cliente muestra la que sabe mostrar. Remitente y destinatario son el propio
 * usuario, con el nombre "Inboxa": el mail se inserta, nunca se envía.
 */
export function buildMime(mail: {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  date: Date;
}): string {
  const boundary = `inboxa-${crypto.randomUUID().slice(0, 8)}`;
  const part = (contentType: string, content: string) =>
    [
      `--${boundary}`,
      `Content-Type: ${contentType}; charset=UTF-8`,
      "Content-Transfer-Encoding: base64",
      "",
      toBase64(content),
    ].join(LINE_END);

  return [
    `From: Inboxa <${mail.from}>`,
    `To: Inboxa <${mail.to}>`,
    `Subject: ${encodeSubject(mail.subject)}`,
    `Date: ${mail.date.toUTCString()}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    part("text/plain", mail.text),
    part("text/html", mail.html),
    `--${boundary}--`,
    "",
  ].join(LINE_END);
}
