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
/** The most Gmail accepts per page in messages.list. */
const MAX_PER_PAGE = 500;
/**
 * 403 errors that are NOT fixed by reconnecting: usage limits (wait) and the
 * API disabled in Google Cloud (our configuration, not the user's).
 */
const NOT_FIXED_BY_RECONNECTING = [
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "accessNotConfigured",
];

export type GmailOptions = {
  /**
   * Returns a valid access token. The connector does not know where it comes from
   * (the user's OAuth today, a domain service account tomorrow).
   * Called on every request: whoever provides it takes care of renewing it.
   */
  getToken: () => Promise<string>;
  /** Injectable for the tests; by default, the global fetch. */
  fetch?: typeof fetch;
  /** How many emails are requested in parallel when reading the details. */
  batchSize?: number;
  /**
   * The account's address, if already known. Otherwise it is asked from the Gmail profile
   * (only once): that way it is surely the connected account.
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
    // Gmail accepts `after:` with seconds since 1970.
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

    // The listing only brings IDs: the details are requested in batches, in parallel,
    // to go fast without going over the API usage limit.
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
    // In Gmail, "folders" are labels. A single read of the list
    // is enough for the three cases (exists by id, exists by name, does not exist).
    const { labels = [] } = await this.request<{ labels?: GmailLabel[] }>("/labels");

    const sameName = (e: GmailLabel) =>
      e.name.toLocaleLowerCase() === name.toLocaleLowerCase();

    const byId = id === null ? undefined : labels.find((e) => e.id === id);
    if (byId) {
      if (byId.name === name) return { id: byId.id, name: byId.name };
      // If ANOTHER label already uses the new name, Gmail would reject the
      // rename (409) on every run. That one is adopted: new emails go there.
      const other = labels.find((e) => e.id !== byId.id && sameName(e));
      if (other) return { id: other.id, name: other.name };
      // Renaming (instead of creating another) keeps the emails the label already had.
      const renamed = await this.request<GmailLabel>(
        `/labels/${encodeURIComponent(byId.id)}`,
        { method: "PATCH", body: JSON.stringify({ name: name }) },
      );
      return { id: renamed.id, name: renamed.name };
    }

    // Label names are case-insensitive: creating "facturas" when
    // "Facturas" exists gives an error.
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
      // 409: another run created it between the read and the POST. That one is used.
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
    // messages/insert leaves it in the mailbox as if it had arrived: it does not go through
    // an outgoing server and nobody else gets it (send would be something else).
    // messages.insert is a POST to /messages: the method name does not go in the URL
    // (unlike /messages/send and /messages/import).
    const inserted = await this.request<{ id: string }>("/messages", {
      method: "POST",
      body: JSON.stringify({
        raw: Buffer.from(mime, "utf8").toString("base64url"),
        labelIds: [INBOX, UNREAD, folderId],
      }),
    });
    return inserted.id;
  }

  /** The connected account's address; asked from the profile only once. */
  private accountEmail(): Promise<string> {
    this.email ??= this.request<{ emailAddress: string }>("/profile").then(
      (profile) => profile.emailAddress,
      (error: unknown) => {
        // If it failed, let the next request try again.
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

  /** Makes an authenticated request to the API and translates the errors. */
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
        `Gmail rejected the access (${response.status} ${reason}). The mail has to be connected again.`,
      );
    }
    throw new GmailResponseError(
      response.status,
      `Gmail answered ${response.status} (${reason}) on ${path}`,
    );
  }
}

/** Opens the thread in Gmail on the web, in the right account if several are open. */
function threadLink(email: string, threadId: string): string {
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(email)}#all/${threadId}`;
}

/** Gmail HTTP error that is not fixed by reconnecting; keeps the code. */
class GmailResponseError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "GmailResponseError";
  }
}

/** Reads the reason Google puts in the body of an error, if there is one. */
async function errorReason(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      error?: { errors?: { reason?: string }[]; status?: string };
    };
    return body.error?.errors?.[0]?.reason ?? body.error?.status ?? "unknown";
  } catch {
    return "unknown";
  }
}
