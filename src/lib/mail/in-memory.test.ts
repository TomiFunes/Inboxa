import { describe, expect, test } from "vitest";
import { InMemoryConnector } from "./in-memory";
import type { Mail } from "./types";

const mail = (id: string, date: string, folders = ["INBOX"]): Mail => ({
  id,
  threadId: `h-${id}`,
  from: "ana@empresa.com",
  subject: `Asunto ${id}`,
  date: new Date(date),
  snippet: "",
  bodyText: "",
  folders,
  link: `https://mail.test/h-${id}`,
});

describe("InMemoryConnector", () => {
  test("lists only the inbox since the date, most recent first", async () => {
    const connector = new InMemoryConnector([
      mail("viejo", "2026-12-01T08:00:00Z"),
      mail("nuevo", "2026-12-07T08:00:00Z"),
      mail("medio", "2026-12-06T08:00:00Z"),
      mail("archivado", "2026-12-07T09:00:00Z", ["Label_1"]),
    ]);

    const mails = await connector.listMailsSince(new Date("2026-12-05T00:00:00Z"));

    expect(mails.map((m) => m.id)).toEqual(["nuevo", "medio"]);
  });

  test("respects the limit", async () => {
    const connector = new InMemoryConnector([
      mail("a", "2026-12-07T08:00:00Z"),
      mail("b", "2026-12-07T09:00:00Z"),
    ]);
    const mails = await connector.listMailsSince(new Date(0), { limit: 1 });
    expect(mails.map((m) => m.id)).toEqual(["b"]);
  });

  test("moveThreadToFolder moves every message of the thread", async () => {
    const connector = new InMemoryConnector([
      { ...mail("a", "2026-12-07T08:00:00Z"), threadId: "h1" },
      { ...mail("b", "2026-12-07T09:00:00Z"), threadId: "h1" },
      { ...mail("c", "2026-12-07T10:00:00Z"), threadId: "h2" },
    ]);
    const folder = await connector.ensureFolder({ id: null, name: "Facturas" });

    await connector.moveThreadToFolder("h1", folder.id);

    expect(connector.foldersOf("a")).toEqual([folder.id]);
    expect(connector.foldersOf("b")).toEqual([folder.id]);
    expect(connector.foldersOf("c")).toEqual(["INBOX"]);
  });

  test("tagThreadWithFolder leaves the thread in the inbox", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const folder = await connector.ensureFolder({ id: null, name: "Urgente" });

    await connector.tagThreadWithFolder("h-a", folder.id);
    await connector.tagThreadWithFolder("h-a", folder.id);

    expect(connector.foldersOf("a")).toEqual(["INBOX", folder.id]);
  });

  test("fails with a missing thread", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const folder = await connector.ensureFolder({ id: null, name: "X" });
    await expect(
      connector.moveThreadToFolder("inventado", folder.id),
    ).rejects.toThrow();
    await expect(
      connector.tagThreadWithFolder("inventado", folder.id),
    ).rejects.toThrow();
  });

  test("does not allow moving to a folder that does not exist", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    await expect(
      connector.moveThreadToFolder("h-a", "inventada"),
    ).rejects.toThrow(/Folder/);
  });

  describe("ensureFolder", () => {
    test("without an id, creates the folder", async () => {
      const connector = new InMemoryConnector();
      const folder = await connector.ensureFolder({ id: null, name: "Facturas" });
      expect(folder.name).toBe("Facturas");
      expect(connector.folders()).toEqual([folder]);
    });

    test("without an id, returns the existing one with the same name (case-insensitive)", async () => {
      const connector = new InMemoryConnector();
      const invoices = await connector.ensureFolder({ id: null, name: "Facturas" });
      expect(
        await connector.ensureFolder({ id: null, name: "facturas" }),
      ).toEqual(invoices);
      expect(connector.folders()).toHaveLength(1);
    });

    test("with an id and another name, renames it and keeps the id and the emails", async () => {
      const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
      const old = await connector.ensureFolder({ id: null, name: "Informativo" });
      await connector.moveThreadToFolder("h-a", old.id);

      const renamed = await connector.ensureFolder({ id: old.id, name: "FYI" });

      expect(renamed).toEqual({ id: old.id, name: "FYI" });
      expect(connector.folders()).toEqual([renamed]);
      expect(connector.foldersOf("a")).toEqual([old.id]);
    });

    test("with an id and a name another folder already uses, returns that other one", async () => {
      const connector = new InMemoryConnector();
      const old = await connector.ensureFolder({ id: null, name: "Informativo" });
      const other = await connector.ensureFolder({ id: null, name: "FYI" });

      expect(await connector.ensureFolder({ id: old.id, name: "fyi" })).toEqual(other);
      expect(connector.folders()).toEqual([old, other]);
    });

    test("with a deleted id, creates it again", async () => {
      const connector = new InMemoryConnector();
      const old = await connector.ensureFolder({ id: null, name: "Facturas" });
      connector.deleteFolder(old.id);

      const renamed = await connector.ensureFolder({ id: old.id, name: "Facturas" });

      expect(renamed.id).not.toBe(old.id);
      expect(connector.folders()).toEqual([renamed]);
    });
  });

  test("what it returns is a copy: changing it does not change the connector", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const [copy] = await connector.listMailsSince(new Date(0));
    copy.folders.push("trampa");
    expect(connector.foldersOf("a")).toEqual(["INBOX"]);
  });
});

describe("InMemoryConnector: links and insertion", () => {
  test("each email has a link to its thread", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const [listing] = await connector.listMailsSince(new Date(0));
    expect(listing.link).toBe("https://mail.test/h-a");
  });

  test("insertIntoInbox returns an id and the email shows up in inserted()", async () => {
    const connector = new InMemoryConnector();
    const data = { subject: "Resumen", text: "t", html: "<p>h</p>", folderId: "c-1" };

    const id = await connector.insertIntoInbox(data);

    expect(id).toEqual(expect.any(String));
    expect(connector.inserted()).toEqual([{ ...data, id }]);
  });
});

describe("InMemoryConnector: archived", () => {
  test("with includeArchived it also lists what is not in the inbox", async () => {
    const connector = new InMemoryConnector([
      mail("bandeja", "2026-12-07T08:00:00Z"),
      mail("archivado", "2026-12-07T09:00:00Z", ["Label_1"]),
    ]);

    const all = await connector.listMailsSince(new Date(0), { includeArchived: true });
    const inbox = await connector.listMailsSince(new Date(0));

    expect(all.map((m) => m.id)).toEqual(["archivado", "bandeja"]);
    expect(inbox.map((m) => m.id)).toEqual(["bandeja"]);
  });
});
