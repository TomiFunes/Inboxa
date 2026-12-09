// Builds an email in MIME format (RFC 5322 / 2045), which is what Gmail asks for
// to insert a message. Pure functions: tested without the network.

const LINE_END = "\r\n";
const MAX_LINE_LENGTH = 76;

/** A subject fit for a header: if it is not ASCII, it goes as an "encoded word" (RFC 2047). */
export function encodeSubject(subject: string): string {
  if (/^[\x20-\x7e]*$/.test(subject)) return subject;
  return `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
}

/** Text in base64, split into lines of 76 characters as MIME asks. */
function toBase64(text: string): string {
  const base64 = Buffer.from(text, "utf8").toString("base64");
  const lines: string[] = [];
  for (let i = 0; i < base64.length; i += MAX_LINE_LENGTH) {
    lines.push(base64.slice(i, i + MAX_LINE_LENGTH));
  }
  return lines.join(LINE_END);
}

/**
 * Email with a plain text and an HTML version (multipart/alternative): each
 * client shows the one it can. Sender and recipient are the user
 * themself, with the name "Inboxa": the email is inserted, never sent.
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
