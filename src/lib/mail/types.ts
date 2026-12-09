// Common contract for any mail provider (Gmail today, Outlook later).
// Inboxa's core (AI, scheduler, UI) only knows these types: it never
// imports anything specific to a provider.

/** An email, already normalized: the same whether it comes from Gmail or Outlook. */
export type Mail = {
  /** The email's ID at the provider. */
  id: string;
  /** ID of the thread it belongs to. */
  threadId: string;
  /** Sender as it comes in the header, e.g. `Ana <ana@empresa.com>`. */
  from: string;
  subject: string;
  date: Date;
  /** Short snippet the provider gives, useful for listings. */
  snippet: string;
  /** Body as plain text (if the email only had HTML, without tags). */
  bodyText: string;
  /** IDs of the folders the email is in. */
  folders: string[];
  /** Link to open the thread at the provider; the connector builds it. */
  link: string;
};

/** An email Inboxa leaves in the user's own inbox (never sent). */
export type MailToInsert = {
  subject: string;
  text: string;
  html: string;
  /** Folder it gets besides the inbox. */
  folderId: string;
};

export type Folder = {
  id: string;
  name: string;
};

export type ListOptions = {
  /** Maximum number of emails to return (most recent first). */
  limit?: number;
  /**
   * Also those no longer in the inbox (archived or
   * moved to a folder). Never the sent ones, drafts, spam or trash.
   */
  includeArchived?: boolean;
};

export interface MailConnector {
  /** Inbox emails received since `since`, most recent first. */
  listMailsSince(since: Date, options?: ListOptions): Promise<Mail[]>;
  /**
   * Puts the folder on EVERY message of the thread and takes them out of the
   * inbox. It works by thread because that is how the provider shows it:
   * moving a single message would leave the rest of the thread in the inbox.
   */
  moveThreadToFolder(threadId: string, folderId: string): Promise<void>;
  /** Puts the folder on the thread without taking it out of the inbox. */
  tagThreadWithFolder(threadId: string, folderId: string): Promise<void>;
  /**
   * Makes sure the folder exists and is called `name`:
   * 1. If `id` exists at the provider, renames it if needed (the emails
   *    it already had stay in it) and returns it. If another folder already uses that
   *    name, returns that other one instead of renaming (there cannot be two).
   * 2. Otherwise (`id` null or the folder was deleted), returns the one with that
   *    name, case-insensitive.
   * 3. If that does not exist either, creates it.
   */
  ensureFolder(folder: { id: string | null; name: string }): Promise<Folder>;
  /**
   * Leaves an unread email in the user's inbox, with the folder
   * on it. It INSERTS it in their mailbox: it never sends it. Returns its id.
   */
  insertIntoInbox(mail: MailToInsert): Promise<string>;
}

/**
 * The provider rejected the connection (expired token that cannot be renewed,
 * revoked permission, disabled API). The fix is for the user to connect
 * their mail again; retrying does not help.
 */
export class MailConnectionError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "MailConnectionError";
  }
}
