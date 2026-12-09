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
  link: `https://correo.test/h-${id}`,
});

describe("ConectorEnMemoria", () => {
  test("lista solo la bandeja de entrada desde la fecha, más recientes primero", async () => {
    const connector = new InMemoryConnector([
      mail("viejo", "2026-12-01T08:00:00Z"),
      mail("nuevo", "2026-12-07T08:00:00Z"),
      mail("medio", "2026-12-06T08:00:00Z"),
      mail("archivado", "2026-12-07T09:00:00Z", ["Label_1"]),
    ]);

    const mails = await connector.listMailsSince(new Date("2026-12-05T00:00:00Z"));

    expect(mails.map((m) => m.id)).toEqual(["nuevo", "medio"]);
  });

  test("respeta el límite", async () => {
    const connector = new InMemoryConnector([
      mail("a", "2026-12-07T08:00:00Z"),
      mail("b", "2026-12-07T09:00:00Z"),
    ]);
    const mails = await connector.listMailsSince(new Date(0), { limit: 1 });
    expect(mails.map((m) => m.id)).toEqual(["b"]);
  });

  test("moverConversacionACarpeta mueve todos los mensajes del hilo", async () => {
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

  test("marcarConversacionConCarpeta deja el hilo en la bandeja", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const folder = await connector.ensureFolder({ id: null, name: "Urgente" });

    await connector.tagThreadWithFolder("h-a", folder.id);
    await connector.tagThreadWithFolder("h-a", folder.id);

    expect(connector.foldersOf("a")).toEqual(["INBOX", folder.id]);
  });

  test("falla con un hilo inexistente", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const folder = await connector.ensureFolder({ id: null, name: "X" });
    await expect(
      connector.moveThreadToFolder("inventado", folder.id),
    ).rejects.toThrow();
    await expect(
      connector.tagThreadWithFolder("inventado", folder.id),
    ).rejects.toThrow();
  });

  test("no deja mover a una carpeta que no existe", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    await expect(
      connector.moveThreadToFolder("h-a", "inventada"),
    ).rejects.toThrow(/carpeta/);
  });

  describe("asegurarCarpeta", () => {
    test("sin id, crea la carpeta", async () => {
      const connector = new InMemoryConnector();
      const folder = await connector.ensureFolder({ id: null, name: "Facturas" });
      expect(folder.name).toBe("Facturas");
      expect(connector.folders()).toEqual([folder]);
    });

    test("sin id, devuelve la existente con el mismo nombre (sin distinguir mayúsculas)", async () => {
      const connector = new InMemoryConnector();
      const invoices = await connector.ensureFolder({ id: null, name: "Facturas" });
      expect(
        await connector.ensureFolder({ id: null, name: "facturas" }),
      ).toEqual(invoices);
      expect(connector.folders()).toHaveLength(1);
    });

    test("con id y otro nombre, la renombra y conserva el id y los mails", async () => {
      const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
      const old = await connector.ensureFolder({ id: null, name: "Informativo" });
      await connector.moveThreadToFolder("h-a", old.id);

      const renamed = await connector.ensureFolder({ id: old.id, name: "FYI" });

      expect(renamed).toEqual({ id: old.id, name: "FYI" });
      expect(connector.folders()).toEqual([renamed]);
      expect(connector.foldersOf("a")).toEqual([old.id]);
    });

    test("con id y un nombre que ya usa otra carpeta, devuelve esa otra", async () => {
      const connector = new InMemoryConnector();
      const old = await connector.ensureFolder({ id: null, name: "Informativo" });
      const other = await connector.ensureFolder({ id: null, name: "FYI" });

      expect(await connector.ensureFolder({ id: old.id, name: "fyi" })).toEqual(other);
      expect(connector.folders()).toEqual([old, other]);
    });

    test("con un id borrado, la recrea", async () => {
      const connector = new InMemoryConnector();
      const old = await connector.ensureFolder({ id: null, name: "Facturas" });
      connector.deleteFolder(old.id);

      const renamed = await connector.ensureFolder({ id: old.id, name: "Facturas" });

      expect(renamed.id).not.toBe(old.id);
      expect(connector.folders()).toEqual([renamed]);
    });
  });

  test("lo que devuelve es una copia: modificarlo no cambia el conector", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const [copy] = await connector.listMailsSince(new Date(0));
    copy.folders.push("trampa");
    expect(connector.foldersOf("a")).toEqual(["INBOX"]);
  });
});

describe("ConectorEnMemoria: enlaces e inserción", () => {
  test("cada mail tiene un enlace a su conversación", async () => {
    const connector = new InMemoryConnector([mail("a", "2026-12-07T08:00:00Z")]);
    const [listing] = await connector.listMailsSince(new Date(0));
    expect(listing.link).toBe("https://correo.test/h-a");
  });

  test("insertarEnBandeja devuelve un id y queda en insertados()", async () => {
    const connector = new InMemoryConnector();
    const data = { subject: "Resumen", text: "t", html: "<p>h</p>", folderId: "c-1" };

    const id = await connector.insertIntoInbox(data);

    expect(id).toEqual(expect.any(String));
    expect(connector.inserted()).toEqual([{ ...data, id }]);
  });
});

describe("ConectorEnMemoria: archivados", () => {
  test("con incluirArchivados lista también lo que no está en la bandeja", async () => {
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
