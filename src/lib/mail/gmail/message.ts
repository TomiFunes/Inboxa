import type { Mail } from "../types";

// (Partial) shape of a Gmail API message with format=full.
// https://developers.google.com/gmail/api/reference/rest/v1/users.messages

export type GmailPart = {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; size?: number; attachmentId?: string };
  parts?: GmailPart[];
};

export type GmailMessage = {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  /** Milliseconds since 1970, as text. */
  internalDate?: string;
  payload?: GmailPart;
};

/** Value of a header (case-insensitive), or "" if it is not there. */
export function header(part: GmailPart | undefined, name: string): string {
  const wanted = name.toLowerCase();
  return (
    part?.headers?.find((h) => h.name.toLowerCase() === wanted)?.value ?? ""
  );
}

/** Charset declared in a part's Content-Type, if any. */
function charsetOf(part: GmailPart): string {
  const contentType = header(part, "Content-Type");
  return /charset="?([^";\s]+)"?/i.exec(contentType)?.[1] ?? "utf-8";
}

/**
 * Gmail delivers the content in base64url (URL-safe base64: it uses - and _
 * instead of + and /). We decode it respecting the email's charset.
 */
export function decodeBody(data: string, charset = "utf-8"): string {
  const bytes = Buffer.from(data, "base64url");
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    // Charset unknown to Node: better a text with some odd symbol
    // than losing the whole email.
    return new TextDecoder("utf-8").decode(bytes);
  }
}

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

/** HTML → readable text. It does not try to be perfect: enough for the AI to read it. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e] ?? e)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

/** First part (depth-first) with that type that is not an attachment. */
function findPart(part: GmailPart, mimeType: string): GmailPart | undefined {
  if (part.mimeType === mimeType && !part.filename && part.body?.data) {
    return part;
  }
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found) return found;
  }
  return undefined;
}

/** Body as text: prefers text/plain; if there is only HTML, converts it. */
export function bodyAsText(payload: GmailPart | undefined): string {
  if (!payload) return "";
  const plain = findPart(payload, "text/plain");
  if (plain?.body?.data) {
    return decodeBody(plain.body.data, charsetOf(plain)).trim();
  }
  const html = findPart(payload, "text/html");
  if (html?.body?.data) {
    return htmlToText(decodeBody(html.body.data, charsetOf(html)));
  }
  return "";
}

/** Converts a Gmail message to our Mail type. */
/** Without `link`: building it needs the account, and the connector knows that. */
export function toMail(message: GmailMessage): Omit<Mail, "link"> {
  return {
    id: message.id,
    threadId: message.threadId,
    from: header(message.payload, "From"),
    subject: header(message.payload, "Subject") || "(sin asunto)",
    // internalDate is when Gmail received it; the Date header is written by
    // the sender and can be wrong or missing.
    date: new Date(Number(message.internalDate ?? 0)),
    // Gmail sends the snippet with HTML entities (&#39;, &amp;...).
    snippet: htmlToText(message.snippet ?? ""),
    bodyText: bodyAsText(message.payload),
    folders: message.labelIds ?? [],
  };
}
