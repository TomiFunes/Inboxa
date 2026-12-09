import {
  MailConnectionError,
  type Folder,
  type Mail,
  type MailConnector,
  type MailToInsert,
  type ListOptions,
} from "../types";
import { toMail, type GmailMessage } from "./message";
import { buildMime } from "./mime";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const INBOX = "INBOX";
const UNREAD = "UNREAD";
/** Máximo que acepta Gmail por página en messages.list. */
const MAX_PER_PAGE = 500;
/**
 * Errores 403 que NO se arreglan reconectando: límites de uso (esperar) y la
 * API deshabilitada en Google Cloud (configuración nuestra, no del usuario).
 */
const NOT_FIXED_BY_RECONNECTING = [
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "accessNotConfigured",
];

export type GmailOptions = {
  /**
   * Devuelve un access token vigente. El conector no sabe de dónde sale
   * (OAuth del usuario hoy, cuenta de servicio del dominio mañana).
   * Se llama en cada pedido: quien lo provee se encarga de renovarlo.
   */
  getToken: () => Promise<string>;
  /** Inyectable para los tests; por defecto, el fetch global. */
  fetch?: typeof fetch;
  /** Cuántos mails se piden en paralelo al leer el detalle. */
  batchSize?: number;
  /**
   * Dirección de la cuenta, si ya se conoce. Si no, se pide al perfil de Gmail
   * (una sola vez): así es seguro que es la cuenta conectada.
   */
  email?: string;
};

type ListResponse = {
  messages?: { id: string }[];
  nextPageToken?: string;
};

type GmailLabel = { id: string; name: string };

export class GmailConnector implements MailConnector {
  private readonly getToken: () => Promise<string>;
  private readonly fetch: typeof fetch;
  private readonly batchSize: number;
  private email: Promise<string> | undefined;

  constructor({ getToken, fetch: f = fetch, batchSize = 10, email }: GmailOptions) {
    this.getToken = getToken;
    this.fetch = f;
    this.batchSize = batchSize;
    this.email = email === undefined ? undefined : Promise.resolve(email);
  }

  async listMailsSince(
    since: Date,
    { limit, includeArchived = false }: ListOptions = {},
  ): Promise<Mail[]> {
    const searchScope = includeArchived ? "-in:sent -in:drafts -in:spam -in:trash" : "in:inbox";
    // Gmail acepta `after:` con segundos desde 1970.
    const q = `${searchScope} after:${Math.floor(since.getTime() / 1000)}`;
    const ids: string[] = [];
    let pageToken: string | undefined;

    do {
      const missing = limit === undefined ? MAX_PER_PAGE : limit - ids.length;
      const params = new URLSearchParams({
        q,
        maxResults: String(Math.min(MAX_PER_PAGE, missing)),
      });
      if (pageToken) params.set("pageToken", pageToken);

      const page = await this.request<ListResponse>(`/messages?${params}`);
      ids.push(...(page.messages ?? []).map((m) => m.id));
      pageToken = page.nextPageToken;
    } while (pageToken && (limit === undefined || ids.length < limit));

    // El listado solo trae IDs: el detalle se pide de a lotes, en paralelo,
    // para ir rápido sin superar el límite de uso de la API.
    const mails: Mail[] = [];
    const email = ids.length > 0 ? await this.accountEmail() : "";
    for (let i = 0; i < ids.length; i += this.batchSize) {
      const batch = ids.slice(i, i + this.batchSize);
      const messages = await Promise.all(
        batch.map((id) =>
          this.request<GmailMessage>(`/messages/${encodeURIComponent(id)}?format=full`),
        ),
      );
      mails.push(
        ...messages.map((m) => {
          const mail = toMail(m);
          return { ...mail, link: threadLink(email, mail.threadId) };
        }),
      );
    }
    return mails.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  async moveThreadToFolder(threadId: string, folderId: string): Promise<void> {
    await this.modifyThread(threadId, {
      addLabelIds: [folderId],
      removeLabelIds: [INBOX],
    });
  }

  async tagThreadWithFolder(threadId: string, folderId: string): Promise<void> {
    await this.modifyThread(threadId, { addLabelIds: [folderId] });
  }

  async ensureFolder({
    id,
    name,
  }: {
    id: string | null;
    name: string;
  }): Promise<Folder> {
    // En Gmail las "carpetas" son etiquetas. Una sola lectura de la lista
    // alcanza para los tres casos (existe por id, existe por nombre, no existe).
    const { labels = [] } = await this.request<{ labels?: GmailLabel[] }>("/labels");

    const sameName = (e: GmailLabel) =>
      e.name.toLocaleLowerCase() === name.toLocaleLowerCase();

    const byId = id === null ? undefined : labels.find((e) => e.id === id);
    if (byId) {
      if (byId.name === name) return { id: byId.id, name: byId.name };
      // Si OTRA etiqueta ya usa el nombre nuevo, Gmail rechazaría el cambio de
      // nombre (409) en cada corrida. Se adopta esa: los mails nuevos van ahí.
      const other = labels.find((e) => e.id !== byId.id && sameName(e));
      if (other) return { id: other.id, name: other.name };
      // Renombrar (y no crear otra) conserva los mails que ya tenía la etiqueta.
      const renamed = await this.request<GmailLabel>(
        `/labels/${encodeURIComponent(byId.id)}`,
        { method: "PATCH", body: JSON.stringify({ name: name }) },
      );
      return { id: renamed.id, name: renamed.name };
    }

    // Los nombres de etiqueta no distinguen mayúsculas: crear "facturas" si
    // existe "Facturas" da error.
    const byName = labels.find(sameName);
    if (byName) return { id: byName.id, name: byName.name };

    try {
      const created = await this.request<GmailLabel>("/labels", {
        method: "POST",
        body: JSON.stringify({
          name: name,
          labelListVisibility: "labelShow",
          messageListVisibility: "show",
        }),
      });
      return { id: created.id, name: created.name };
    } catch (error) {
      // 409: otra corrida la creó entre la lectura y el POST. Se usa esa.
      if (!(error instanceof GmailResponseError && error.status === 409)) throw error;
      const { labels: existingLabels = [] } = await this.request<{ labels?: GmailLabel[] }>(
        "/labels",
      );
      const createdByAnother = existingLabels.find(sameName);
      if (!createdByAnother) throw error;
      return { id: createdByAnother.id, name: createdByAnother.name };
    }
  }

  async insertIntoInbox({ subject, text, html, folderId }: MailToInsert): Promise<string> {
    const email = await this.accountEmail();
    const mime = buildMime({ from: email, to: email, subject, text, html, date: new Date() });
    // messages/insert lo deja en el buzón como si hubiera llegado: no pasa por
    // un servidor de salida ni le llega a nadie más (send sería otra cosa).
    // messages.insert es POST a /messages: el nombre del método no va en la URL
    // (a diferencia de /messages/send y /messages/import).
    const inserted = await this.request<{ id: string }>("/messages", {
      method: "POST",
      body: JSON.stringify({
        raw: Buffer.from(mime, "utf8").toString("base64url"),
        labelIds: [INBOX, UNREAD, folderId],
      }),
    });
    return inserted.id;
  }

  /** Dirección de la cuenta conectada; se pide al perfil una sola vez. */
  private accountEmail(): Promise<string> {
    this.email ??= this.request<{ emailAddress: string }>("/profile").then(
      (profile) => profile.emailAddress,
      (error: unknown) => {
        // Si falló, que el próximo pedido lo intente de nuevo.
        this.email = undefined;
        throw error;
      },
    );
    return this.email;
  }

  private async modifyThread(
    threadId: string,
    changes: { addLabelIds: string[]; removeLabelIds?: string[] },
  ): Promise<void> {
    await this.request(`/threads/${encodeURIComponent(threadId)}/modify`, {
      method: "POST",
      body: JSON.stringify(changes),
    });
  }

  /** Hace un pedido autenticado a la API y traduce los errores. */
  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await this.getToken();
    const response = await this.fetch(`${API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (response.ok) {
      const text = await response.text();
      return (text ? JSON.parse(text) : {}) as T;
    }

    const reason = await errorReason(response);
    if (
      response.status === 401 ||
      (response.status === 403 && !NOT_FIXED_BY_RECONNECTING.includes(reason))
    ) {
      throw new MailConnectionError(
        `Gmail rechazó el acceso (${response.status} ${reason}). Hay que volver a conectar el correo.`,
      );
    }
    throw new GmailResponseError(
      response.status,
      `Gmail respondió ${response.status} (${reason}) en ${path}`,
    );
  }
}

/** Abre la conversación en Gmail web, en la cuenta correcta si hay varias abiertas. */
function threadLink(email: string, threadId: string): string {
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(email)}#all/${threadId}`;
}

/** Error HTTP de Gmail que no se arregla reconectando; guarda el código. */
class GmailResponseError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "GmailResponseError";
  }
}

/** Lee el motivo que Google pone en el cuerpo de un error, si lo hay. */
async function errorReason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      error?: { errors?: { reason?: string }[]; status?: string };
    };
    return body.error?.errors?.[0]?.reason ?? body.error?.status ?? "desconocido";
  } catch {
    return "desconocido";
  }
}
