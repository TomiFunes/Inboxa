import type {
  Folder,
  Mail,
  MailConnector,
  MailToInsert,
  ListOptions,
} from "./types";

const INBOX = "INBOX";

/**
 * Conector falso que guarda todo en memoria. Sirve para testear el núcleo
 * (clasificación, scheduler) sin Gmail ni red. Se comporta como el contrato
 * de MailConnector: si un test pasa con este, el núcleo no depende de Gmail.
 */
export class InMemoryConnector implements MailConnector {
  private mails: Mail[];
  private folderList: Folder[] = [];
  private insertedList: (MailToInsert & { id: string })[] = [];
  private nextId = 1;

  /** Si un mail no trae enlace, se le inventa uno por conversación. */
  constructor(mails: (Omit<Mail, "link"> & { link?: string })[] = []) {
    this.mails = mails.map((mail) => ({
      ...mail,
      link: mail.link ?? `https://correo.test/${mail.threadId}`,
      folders: [...mail.folders],
    }));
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
      // Igual que Gmail: no puede haber dos carpetas con el mismo nombre.
      const other = this.folderList.find((c) => c.id !== byId.id && sameName(c));
      if (other) return { ...other };
      byId.name = name;
      return { ...byId };
    }
    const byName = this.folderList.find(sameName);
    if (byName) return { ...byName };
    const folder = { id: `carpeta-${this.nextId++}`, name };
    this.folderList.push(folder);
    return { ...folder };
  }

  async insertIntoInbox(mail: MailToInsert) {
    const id = `insertado-${this.nextId++}`;
    this.insertedList.push({ ...mail, id });
    // Como en Gmail: queda en la bandeja de entrada, así que el próximo
    // listado lo ve. El núcleo tiene que saber no volver a procesarlo.
    this.mails.push({
      id,
      threadId: `hilo-${id}`,
      from: "Inboxa <yo@correo.test>",
      subject: mail.subject,
      date: new Date(),
      snippet: "",
      bodyText: mail.text,
      folders: [INBOX, mail.folderId],
      link: `https://correo.test/hilo-${id}`,
    });
    return id;
  }

  /** Solo para tests: los mails que Inboxa dejó en la bandeja. */
  inserted() {
    return this.insertedList.map((m) => ({ ...m }));
  }

  /** Solo para tests: ver el estado interno. */
  foldersOf(mailId: string): string[] {
    return [...(this.mails.find((m) => m.id === mailId)?.folders ?? [])];
  }

  /** Solo para tests: las carpetas que existen. */
  folders(): Folder[] {
    return this.folderList.map((c) => ({ ...c }));
  }

  /** Solo para tests: simula que el usuario borró la carpeta a mano. */
  deleteFolder(id: string) {
    this.folderList = this.folderList.filter((c) => c.id !== id);
    for (const mail of this.mails) {
      mail.folders = mail.folders.filter((c) => c !== id);
    }
  }

  private threadMails(threadId: string, folderId: string): Mail[] {
    if (!this.folderList.some((c) => c.id === folderId)) {
      throw new Error(`No existe la carpeta ${folderId}`);
    }
    const mails = this.mails.filter((m) => m.threadId === threadId);
    if (mails.length === 0) throw new Error(`No existe la conversación ${threadId}`);
    return mails;
  }
}
