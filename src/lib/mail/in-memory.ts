import type {
  Folder,
  Mail,
  MailConnector,
  MailToInsert,
  ListOptions,
} from "./types";

const INBOX = "INBOX";

/**
 * Fake connector that keeps everything in memory. It is for testing the core
 * (classification, scheduler) without Gmail or the network. It behaves like the
 * MailConnector contract: if a test passes with this one, the core does not depend on Gmail.
 */
export class InMemoryConnector implements MailConnector {
  private mails: Mail[];
  private folderList: Folder[] = [];
  private insertedList: (MailToInsert & { id: string })[] = [];
  private nextId = 1;

  /** If an email has no link, one is made up per thread. */
  constructor(mails: (Omit<Mail, "link"> & { link?: string })[] = []) {
    this.mails = mails.map((mail) => ({
      ...mail,
      link: mail.link ?? `https://mail.test/${mail.threadId}`,
      folders: [...mail.folders],
    }));
  }

  /** A new email arrives in the inbox (for tests that run more than once). */
  receive(mail: Omit<Mail, "link"> & { link?: string }) {
    this.mails.push({ ...mail, link: mail.link ?? `https://mail.test/${mail.threadId}`, folders: [...mail.folders] });
  }

  async listMailsSince(since: Date, { limit, includeArchived = false }: ListOptions = {}) {
    const result = this.mails
      .filter(
        (mail) =>
          mail.date >= since &&
          (includeArchived || mail.folders.includes(INBOX)),
      )
      .sort((a, b) => b.date.getTime() - a.date.getTime());
    return structuredClone(
      limit === undefined ? result : result.slice(0, limit),
    );
  }

  async moveThreadToFolder(threadId: string, folderId: string) {
    for (const mail of this.threadMails(threadId, folderId)) {
      mail.folders = [
        ...mail.folders.filter((c) => c !== INBOX && c !== folderId),
        folderId,
      ];
    }
  }

  async tagThreadWithFolder(threadId: string, folderId: string) {
    for (const mail of this.threadMails(threadId, folderId)) {
      if (!mail.folders.includes(folderId)) mail.folders.push(folderId);
    }
  }

  async ensureFolder({ id, name }: { id: string | null; name: string }) {
    const byId = id === null ? undefined : this.folderList.find((c) => c.id === id);
    const sameName = (c: Folder) =>
      c.name.toLocaleLowerCase() === name.toLocaleLowerCase();
    if (byId) {
      // Same as Gmail: there cannot be two folders with the same name.
      const other = this.folderList.find((c) => c.id !== byId.id && sameName(c));
      if (other) return { ...other };
      byId.name = name;
      return { ...byId };
    }
    const byName = this.folderList.find(sameName);
    if (byName) return { ...byName };
    const folder = { id: `folder-${this.nextId++}`, name };
    this.folderList.push(folder);
    return { ...folder };
  }

  async insertIntoInbox(mail: MailToInsert) {
    const id = `inserted-${this.nextId++}`;
    this.insertedList.push({ ...mail, id });
    // Like in Gmail: it stays in the inbox, so the next
    // listing sees it. The core has to know not to process it again.
    this.mails.push({
      id,
      threadId: `thread-${id}`,
      from: "Inboxa <me@mail.test>",
      subject: mail.subject,
      date: new Date(),
      snippet: "",
      bodyText: mail.text,
      folders: [INBOX, mail.folderId],
      link: `https://mail.test/thread-${id}`,
    });
    return id;
  }

  /** Only for tests: the emails Inboxa left in the inbox. */
  inserted() {
    return this.insertedList.map((m) => ({ ...m }));
  }

  /** Only for tests: see the internal state. */
  foldersOf(mailId: string): string[] {
    return [...(this.mails.find((m) => m.id === mailId)?.folders ?? [])];
  }

  /** Only for tests: the folders that exist. */
  folders(): Folder[] {
    return this.folderList.map((c) => ({ ...c }));
  }

  /** Only for tests: fakes the user deleting the folder by hand. */
  deleteFolder(id: string) {
    this.folderList = this.folderList.filter((c) => c.id !== id);
    for (const mail of this.mails) {
      mail.folders = mail.folders.filter((c) => c !== id);
    }
  }

  private threadMails(threadId: string, folderId: string): Mail[] {
    if (!this.folderList.some((c) => c.id === folderId)) {
      throw new Error(`Folder ${folderId} does not exist`);
    }
    const mails = this.mails.filter((m) => m.threadId === threadId);
    if (mails.length === 0) throw new Error(`Thread ${threadId} does not exist`);
    return mails;
  }
}
