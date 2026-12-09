import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { InMemoryConnector } from "@/lib/mail/in-memory";
import type { Mail } from "@/lib/mail/types";
import {
  FakeClassifier,
  AiConfigurationError,
  type Classification,
} from "@/lib/ai/classifier";
import type { AiMail } from "@/lib/ai/prepare-mail";
import { InMemorySenderStore } from "@/lib/senders/store";
import { InMemoryProcessingStore } from "./store";
import { processInbox } from "./process-inbox";

const USER = "usuario-1";
const now = () => new Date("2026-12-08T11:59:00Z");
const hoursAgo = (h: number) => new Date(now().getTime() - h * 3_600_000);

const mail = (id: string, options: Partial<Mail> = {}): Mail => ({
  id,
  threadId: `h-${id}`,
  from: "Ana <ana@empresa.com>",
  subject: id,
  date: hoursAgo(1),
  snippet: "",
  bodyText: `Cuerpo de ${id}`,
  folders: ["INBOX"],
  link: `https://correo.test/h-${id}`,
  ...options,
});

const classifiedAs = (
  folder: string | null,
  confidence: Classification["confidence"] = "alta",
): Classification => ({ folder, confidence, ask: "", deadline: null });

/** Clasifica según el asunto: "news…" → newsletters, "accion…" → requiere_accion. */
function classifierBySubject(
  rules: Record<string, Classification> = {},
): FakeClassifier {
  return new FakeClassifier((m: AiMail) => {
    if (rules[m.subject]) return rules[m.subject];
    if (m.subject.startsWith("news")) return classifiedAs("newsletters");
    if (m.subject.startsWith("action")) return classifiedAs("requiere_accion");
    return classifiedAs("informativo");
  });
}

function setup(mails: Mail[], classifier = classifierBySubject()) {
  const connector = new InMemoryConnector(mails);
  const store = new InMemoryProcessingStore();
  const deps = { connector, classifier, store, now };
  return { connector, store, classifier, deps };
}

const labelIdOf = (connector: InMemoryConnector, name: string) =>
  connector.folders().find((c) => c.name === name)!.id;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("procesarBandeja", () => {
  test("crea las etiquetas Inboxa/… en el idioma del perfil", async () => {
    const es = setup([]);
    await processInbox(USER, "es", es.deps);
    expect(es.connector.folders().map((c) => c.name)).toEqual([
      "Inboxa/Requiere acción",
      "Inboxa/Por responder",
      "Inboxa/Informativo",
      "Inboxa/Administración",
      "Inboxa/Notificaciones",
      "Inboxa/Newsletters y promociones",
      "Inboxa/Personal",
    ]);

    const en = setup([]);
    await processInbox(USER, "en", en.deps);
    expect(en.connector.folders().map((c) => c.name)).toEqual([
      "Inboxa/Action required",
      "Inboxa/To reply",
      "Inboxa/FYI",
      "Inboxa/Admin",
      "Inboxa/Notifications",
      "Inboxa/Newsletters & promotions",
      "Inboxa/Personal",
    ]);
  });

  test("si cambia el idioma, renombra las etiquetas y los mails siguen etiquetados", async () => {
    const { connector, deps } = setup([mail("news1")]);
    await processInbox(USER, "es", deps);
    const before = connector.folders();
    const idNews = labelIdOf(connector, "Inboxa/Newsletters y promociones");

    await processInbox(USER, "en", deps);

    const after = connector.folders();
    expect(after).toHaveLength(7);
    expect(after.map((c) => c.id)).toEqual(before.map((c) => c.id));
    expect(after.map((c) => c.name)).toContain("Inboxa/Newsletters & promotions");
    expect(connector.foldersOf("news1")).toEqual([idNews]);
  });

  test("si el nombre nuevo ya lo tiene otra etiqueta, la corrida sigue y la adopta", async () => {
    const { connector, store, deps } = setup([]);
    await processInbox(USER, "es", deps);
    // Quedó una etiqueta en inglés de antes (por ejemplo, la base se reinició).
    const old = await connector.ensureFolder({ id: null, name: "Inboxa/FYI" });

    const result = await processInbox(USER, "en", deps);

    expect(result.failed).toBe(0);
    const informativo = (await store.ensureFolders(USER)).find(
      (c) => c.key === "informativo",
    );
    expect(informativo?.externalId).toBe(old.id);
  });

  test("el clasificador recibe el idioma del perfil", async () => {
    const { classifier, deps } = setup([mail("a")]);
    await processInbox(USER, "es", deps);
    expect(classifier.languages).toEqual(["es"]);
  });

  test("mueve lo clasificado con confianza alta", async () => {
    const { connector, deps } = setup([mail("news1")]);
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("news1")).toEqual([
      labelIdOf(connector, "Inboxa/Newsletters & promotions"),
    ]);
    expect(result).toMatchObject({ processed: 1, moved: 1, uncertain: 0, failed: 0 });
  });

  test("requiere acción nunca sale de la bandeja, aunque la confianza sea alta", async () => {
    const { connector, deps } = setup([mail("action1")]);
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("action1")).toEqual([
      "INBOX",
      labelIdOf(connector, "Inboxa/Action required"),
    ]);
    expect(result).toMatchObject({ moved: 0, uncertain: 0 });
  });

  test("un mail personal se etiqueta y no sale de la bandeja, aunque la confianza sea alta", async () => {
    const classifier = classifierBySubject({ cv: classifiedAs("personal") });
    const { connector, deps } = setup([mail("cv")], classifier);
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("cv")).toEqual(["INBOX", labelIdOf(connector, "Inboxa/Personal")]);
    expect(result).toMatchObject({ moved: 0, uncertain: 0, byFolder: { personal: 1 } });
  });

  describe("remitentes personales", () => {
    const fromMili = (id: string) => mail(id, { from: "Milagros <Mili@gmail.com>" });

    async function withSenders(mails: Mail[], classifier = classifierBySubject()) {
      const base = setup(mails, classifier);
      const senders = new InMemorySenderStore();
      await senders.add(USER, "mili@gmail.com");
      return { ...base, senders, deps: { ...base.deps, senders } };
    }

    test("un mail de la lista va a Personal y queda en la bandeja, aunque la IA dijera otra cosa", async () => {
      const { connector, store, deps } = await withSenders([fromMili("cv")]);
      const result = await processInbox(USER, "en", deps);
      expect(connector.foldersOf("cv")).toEqual(["INBOX", labelIdOf(connector, "Inboxa/Personal")]);
      expect(result.byFolder).toEqual({ personal: 1 });
      const personalFolder = (await store.ensureFolders(USER)).find(
        (c) => c.key === "personal",
      )!;
      expect(store.records[0]).toMatchObject({ folderId: personalFolder.id, confidence: "alta" });
    });

    test("si la IA dice requiere_accion, gana la IA", async () => {
      const { connector, deps } = await withSenders([fromMili("action-cv")]);
      await processInbox(USER, "en", deps);
      expect(connector.foldersOf("action-cv")).toEqual([
        "INBOX",
        labelIdOf(connector, "Inboxa/Action required"),
      ]);
    });

    test("la lista se lee una sola vez por corrida", async () => {
      const { senders, deps } = await withSenders([fromMili("a"), fromMili("b"), mail("news1")]);
      const list = vi.spyOn(senders, "list");
      await processInbox(USER, "en", deps);
      expect(list).toHaveBeenCalledTimes(1);
    });

    test("sin almacén de remitentes, todo sigue como antes", async () => {
      const { connector, deps } = setup([fromMili("news2")]);
      await processInbox(USER, "en", deps);
      expect(connector.foldersOf("news2")).toEqual([
        labelIdOf(connector, "Inboxa/Newsletters & promotions"),
      ]);
    });
  });

  test("confianza media queda en la bandeja con la etiqueta", async () => {
    const { connector, deps } = setup(
      [mail("unsure")],
      classifierBySubject({ unsure: classifiedAs("administracion", "media") }),
    );
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("unsure")).toEqual([
      "INBOX",
      labelIdOf(connector, "Inboxa/Admin"),
    ]);
    expect(result).toMatchObject({ processed: 1, moved: 0, uncertain: 1 });
    expect(result.byFolder).toEqual({});
  });

  test("carpeta null no toca Gmail y se registra como dudoso", async () => {
    const { connector, store, deps } = setup(
      [mail("odd")],
      classifierBySubject({ odd: classifiedAs(null, "baja") }),
    );
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("odd")).toEqual(["INBOX"]);
    expect(store.records).toHaveLength(1);
    expect(store.records[0]).toMatchObject({ mailId: "odd", folderId: null, moved: false });
    expect(result.uncertain).toBe(1);
  });

  test("un hilo personal no sale de la bandeja aunque el mensaje nuevo sea una promo", async () => {
    const { connector, store, deps } = setup([mail("news3", { threadId: "familia" })]);
    const folders = await store.ensureFolders(USER);
    await store.saveProcessed(USER, {
      mailId: "viejo-familia",
      threadId: "familia",
      folderId: folders.find((c) => c.key === "personal")!.id,
      confidence: "alta",
      ask: "",
      deadline: null,
      moved: false,
      sender: "x",
      subject: "x",
      receivedAt: hoursAgo(100),
    });

    const result = await processInbox(USER, "en", deps);

    expect(connector.foldersOf("news3")).toContain("INBOX");
    expect(result.moved).toBe(0);
  });

  test("un hilo con requiere_accion previo no sale de la bandeja", async () => {
    const { connector, store, deps } = setup([mail("news2", { threadId: "h1" })]);
    const folders = await store.ensureFolders(USER);
    await store.saveProcessed(USER, {
      mailId: "viejo",
      threadId: "h1",
      folderId: folders.find((c) => c.key === "requiere_accion")!.id,
      confidence: "alta",
      ask: "Aprobar",
      deadline: null,
      moved: false,
      sender: "x",
      subject: "x",
      receivedAt: hoursAgo(100),
    });

    await processInbox(USER, "en", deps);

    expect(connector.foldersOf("news2")).toContain("INBOX");
  });

  test("varios mensajes del mismo hilo: se clasifica solo el más nuevo", async () => {
    const { classifier, store, deps } = setup([
      mail("viejo", { threadId: "h1", date: hoursAgo(5) }),
      mail("nuevo", { threadId: "h1", date: hoursAgo(2) }),
    ]);
    await processInbox(USER, "en", deps);
    expect(classifier.calls.map((m) => m.subject)).toEqual(["nuevo"]);
    expect(store.records.map((r) => r.mailId)).toEqual(["nuevo"]);
  });

  test("segunda corrida no vuelve a clasificar", async () => {
    const { classifier, deps } = setup([mail("action1"), mail("b")]);
    await processInbox(USER, "en", deps);
    const calls = classifier.calls.length;

    const second = await processInbox(USER, "en", deps);

    expect(classifier.calls).toHaveLength(calls);
    expect(second).toEqual({
      processed: 0,
      moved: 0,
      uncertain: 0,
      failed: 0,
      byFolder: {},
      mails: [],
    });
  });

  test("ignora mails fuera de la ventana de 72 h", async () => {
    const { classifier, deps } = setup([
      mail("viejo", { date: hoursAgo(73) }),
      mail("nuevo", { date: hoursAgo(71) }),
    ]);
    await processInbox(USER, "en", deps);
    expect(classifier.calls.map((m) => m.subject)).toEqual(["nuevo"]);
  });

  test("si falla un mail, los demás siguen y el fallido se reintenta", async () => {
    let healthy = false;
    const classifier = new FakeClassifier((m) => {
      if (m.subject === "b" && !healthy) throw new Error("529");
      return classifiedAs("informativo");
    });
    const { store, deps } = setup(
      [
        mail("a", { date: hoursAgo(3) }),
        mail("b", { date: hoursAgo(2) }),
        mail("c", { date: hoursAgo(1) }),
      ],
      classifier,
    );

    const first = await processInbox(USER, "en", deps);
    expect(first).toMatchObject({ processed: 2, failed: 1 });
    expect(store.records).toHaveLength(2);

    healthy = true;
    const before = classifier.calls.length;
    await processInbox(USER, "en", deps);
    expect(classifier.calls.slice(before).map((m) => m.subject)).toEqual(["b"]);
  });

  test("ErrorDeConfiguracionIA corta la corrida", async () => {
    const { deps } = setup(
      [mail("a"), mail("b")],
      new FakeClassifier(() => {
        throw new AiConfigurationError("sin modelo");
      }),
    );
    await expect(processInbox(USER, "en", deps)).rejects.toBeInstanceOf(
      AiConfigurationError,
    );
  });

  test("si el primer mail muestra un error de configuración, no se intenta con los demás", async () => {
    const classifier = new FakeClassifier(() => {
      throw new AiConfigurationError("clave inválida");
    });
    const { deps } = setup([mail("a"), mail("b"), mail("c")], classifier);
    await expect(processInbox(USER, "en", deps)).rejects.toBeInstanceOf(
      AiConfigurationError,
    );
    expect(classifier.calls).toHaveLength(1);
  });

    test("etiqueta borrada a mano se recrea", async () => {
    const { connector, store, deps } = setup([]);
    await processInbox(USER, "en", deps);
    const oldId = labelIdOf(connector, "Inboxa/FYI");
    connector.deleteFolder(oldId);

    await processInbox(USER, "en", deps);

    const newId = labelIdOf(connector, "Inboxa/FYI");
    expect(newId).not.toBe(oldId);
    const saved = (await store.ensureFolders(USER)).find(
      (c) => c.key === "informativo",
    );
    expect(saved?.externalId).toBe(newId);
  });

  test("el primer mail se clasifica antes que el resto", async () => {
    const events: string[] = [];
    const classifier = new FakeClassifier(async (m) => {
      events.push(`inicio ${m.subject}`);
      await new Promise((r) => setTimeout(r, 5));
      events.push(`fin ${m.subject}`);
      return classifiedAs("informativo");
    });
    const { deps } = setup(
      [
        mail("a", { date: hoursAgo(1) }),
        mail("b", { date: hoursAgo(2) }),
        mail("c", { date: hoursAgo(3) }),
      ],
      classifier,
    );

    await processInbox(USER, "en", deps);

    expect(events.slice(0, 2)).toEqual(["inicio a", "fin a"]);
    expect(events).toHaveLength(6);
  });

  test("porCarpeta cuenta por clave", async () => {
    const { deps } = setup([mail("news1"), mail("news2"), mail("action1"), mail("info")]);
    const result = await processInbox(USER, "en", deps);
    expect(result.byFolder).toEqual({
      newsletters: 2,
      requiere_accion: 1,
      informativo: 1,
    });
    expect(result).toMatchObject({ processed: 4, moved: 3, uncertain: 0 });
  });

  test("registra remitente, asunto, fecha y lo que pide, sin el cuerpo", async () => {
    const { store, deps } = setup(
      [mail("action1")],
      classifierBySubject({
        action1: { folder: "requiere_accion", confidence: "alta", ask: "Aprobar", deadline: "hoy" },
      }),
    );
    await processInbox(USER, "en", deps);
    expect(store.records[0]).toMatchObject({
      mailId: "action1",
      threadId: "h-action1",
      sender: "Ana <ana@empresa.com>",
      subject: "action1",
      receivedAt: hoursAgo(1),
      ask: "Aprobar",
      deadline: "hoy",
      moved: false,
    });
    expect(JSON.stringify(store.records[0])).not.toContain("Cuerpo de");
  });

  describe("mails de la corrida", () => {
    test("devuelve cada mail registrado con su clasificación y su enlace", async () => {
      const classifier = new FakeClassifier((m) =>
        m.subject === "action"
          ? { folder: "requiere_accion", confidence: "media", ask: "Aprobar", deadline: "viernes" }
          : classifiedAs("informativo"),
      );
      const { deps } = setup(
        [
          mail("info", { date: hoursAgo(2), from: "Boletín <b@x.com>" }),
          mail("action", { date: hoursAgo(1), from: "Ana <ana@x.com>" }),
        ],
        classifier,
      );

      const result = await processInbox(USER, "en", deps);

      expect(result.mails).toEqual([
        {
          mailId: "action",
          sender: "Ana <ana@x.com>",
          subject: "action",
          folder: "requiere_accion",
          confidence: "media",
          ask: "Aprobar",
          deadline: "viernes",
          link: "https://correo.test/h-action",
        },
        {
          mailId: "info",
          sender: "Boletín <b@x.com>",
          subject: "info",
          folder: "informativo",
          confidence: "alta",
          ask: "",
          deadline: null,
          link: "https://correo.test/h-info",
        },
      ]);
    });

    test("un mail que falló no aparece", async () => {
      const classifier = new FakeClassifier((m) => {
        if (m.subject === "b") throw new Error("529");
        return classifiedAs("informativo");
      });
      const { deps } = setup(
        [mail("a", { date: hoursAgo(2) }), mail("b", { date: hoursAgo(1) })],
        classifier,
      );

      const result = await processInbox(USER, "en", deps);

      expect(result.mails.map((m) => m.mailId)).toEqual(["a"]);
    });

    test("sin pendientes, la lista está vacía", async () => {
      const { deps } = setup([]);
      expect((await processInbox(USER, "en", deps)).mails).toEqual([]);
    });
  });
});
