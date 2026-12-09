import type { Mail } from "../types";

// Forma (parcial) de un mensaje de la API de Gmail con format=full.
// https://developers.google.com/gmail/api/reference/rest/v1/users.messages

export type ParteGmail = {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; size?: number; attachmentId?: string };
  parts?: ParteGmail[];
};

export type MensajeGmail = {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  /** Milisegundos desde 1970, como texto. */
  internalDate?: string;
  payload?: ParteGmail;
};

/** Valor de un encabezado (sin distinguir mayúsculas), o "" si no está. */
export function encabezado(parte: ParteGmail | undefined, nombre: string): string {
  const buscado = nombre.toLowerCase();
  return (
    parte?.headers?.find((h) => h.name.toLowerCase() === buscado)?.value ?? ""
  );
}

/** Charset declarado en el Content-Type de una parte, si hay. */
function charsetDe(parte: ParteGmail): string {
  const tipo = encabezado(parte, "Content-Type");
  return /charset="?([^";\s]+)"?/i.exec(tipo)?.[1] ?? "utf-8";
}

/**
 * Gmail entrega el contenido en base64url (base64 apto para URLs: usa - y _
 * en vez de + y /). Lo decodificamos respetando el charset del mail.
 */
export function decodificarCuerpo(data: string, charset = "utf-8"): string {
  const bytes = Buffer.from(data, "base64url");
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    // Charset desconocido para Node: mejor un texto con algún símbolo raro
    // que perder el mail entero.
    return new TextDecoder("utf-8").decode(bytes);
  }
}

const ENTIDADES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

/** HTML → texto legible. No pretende ser perfecto: alcanza para que la IA lo lea. */
export function htmlATexto(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (e) => ENTIDADES[e] ?? e)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

/** Primera parte (recorriendo en profundidad) con ese tipo, que no sea adjunto. */
function buscarParte(parte: ParteGmail, mimeType: string): ParteGmail | undefined {
  if (parte.mimeType === mimeType && !parte.filename && parte.body?.data) {
    return parte;
  }
  for (const hija of parte.parts ?? []) {
    const encontrada = buscarParte(hija, mimeType);
    if (encontrada) return encontrada;
  }
  return undefined;
}

/** Cuerpo en texto: prefiere text/plain; si solo hay HTML, lo convierte. */
export function cuerpoEnTexto(payload: ParteGmail | undefined): string {
  if (!payload) return "";
  const plano = buscarParte(payload, "text/plain");
  if (plano?.body?.data) {
    return decodificarCuerpo(plano.body.data, charsetDe(plano)).trim();
  }
  const html = buscarParte(payload, "text/html");
  if (html?.body?.data) {
    return htmlATexto(decodificarCuerpo(html.body.data, charsetDe(html)));
  }
  return "";
}

/** Convierte un mensaje de Gmail a nuestro tipo Mail. */
/** Sin `enlace`: para armarlo hace falta la cuenta, y eso lo sabe el conector. */
export function aMail(mensaje: MensajeGmail): Omit<Mail, "enlace"> {
  return {
    id: mensaje.id,
    hiloId: mensaje.threadId,
    de: encabezado(mensaje.payload, "From"),
    asunto: encabezado(mensaje.payload, "Subject") || "(sin asunto)",
    // internalDate es cuándo lo recibió Gmail; el encabezado Date lo escribe
    // el remitente y puede venir mal o faltar.
    fecha: new Date(Number(mensaje.internalDate ?? 0)),
    // Gmail manda el snippet con entidades HTML (&#39;, &amp;...).
    extracto: htmlATexto(mensaje.snippet ?? ""),
    cuerpoTexto: cuerpoEnTexto(mensaje.payload),
    carpetas: mensaje.labelIds ?? [],
  };
}
