import type { Mail } from "../types";

// Forma (parcial) de un mensaje de la API de Gmail con format=full.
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
  /** Milisegundos desde 1970, como texto. */
  internalDate?: string;
  payload?: GmailPart;
};

/** Valor de un encabezado (sin distinguir mayúsculas), o "" si no está. */
export function header(part: GmailPart | undefined, name: string): string {
  const wanted = name.toLowerCase();
  return (
    part?.headers?.find((h) => h.name.toLowerCase() === wanted)?.value ?? ""
  );
}

/** Charset declarado en el Content-Type de una parte, si hay. */
function charsetOf(part: GmailPart): string {
  const contentType = header(part, "Content-Type");
  return /charset="?([^";\s]+)"?/i.exec(contentType)?.[1] ?? "utf-8";
}

/**
 * Gmail entrega el contenido en base64url (base64 apto para URLs: usa - y _
 * en vez de + y /). Lo decodificamos respetando el charset del mail.
 */
export function decodeBody(data: string, charset = "utf-8"): string {
  const bytes = Buffer.from(data, "base64url");
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    // Charset desconocido para Node: mejor un texto con algún símbolo raro
    // que perder el mail entero.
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

/** HTML → texto legible. No pretende ser perfecto: alcanza para que la IA lo lea. */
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

/** Primera parte (recorriendo en profundidad) con ese tipo, que no sea adjunto. */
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

/** Cuerpo en texto: prefiere text/plain; si solo hay HTML, lo convierte. */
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

/** Convierte un mensaje de Gmail a nuestro tipo Mail. */
/** Sin `enlace`: para armarlo hace falta la cuenta, y eso lo sabe el conector. */
export function toMail(message: GmailMessage): Omit<Mail, "link"> {
  return {
    id: message.id,
    threadId: message.threadId,
    from: header(message.payload, "From"),
    subject: header(message.payload, "Subject") || "(sin asunto)",
    // internalDate es cuándo lo recibió Gmail; el encabezado Date lo escribe
    // el remitente y puede venir mal o faltar.
    date: new Date(Number(message.internalDate ?? 0)),
    // Gmail manda el snippet con entidades HTML (&#39;, &amp;...).
    snippet: htmlToText(message.snippet ?? ""),
    bodyText: bodyAsText(message.payload),
    folders: message.labelIds ?? [],
  };
}
