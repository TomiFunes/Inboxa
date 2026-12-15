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
  link: `https://mail.test/h-${id}`,
  ...options,
});

const classifiedAs = (
  folder: string | null,
  confidence: Classification["confidence"] = "high",
): Classification => ({ folder, confidence, ask: "", deadline: null });

/** Clasifica según el asunto: "news…" → newsletters, "accion…" → action_required. */
function classifierBySubject(
  rules: Record<string, Classification> = {},
): FakeClassifier {
  return new FakeClassifier((m: AiMail) => {
    if (rules[m.subject]) return rules[m.subject];
    if (m.subject.startsWith("news")) return classifiedAs("newsletters");
    if (m.subject.startsWith("action")) return classifiedAs("action_required");
    return classifiedAs("fyi");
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

describe("processInbox", () => {
  test("creates the Inboxa/… labels in the profile language", async () => {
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

  test("if the language changes, renames the labels and the emails stay labeled", async () => {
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

  test("if another label already has the new name, the run goes on and adopts it", async () => {
    const { connector, store, deps } = setup([]);
    await processInbox(USER, "es", deps);
    // An English label was left from before (for example, the database was reset).
    const old = await connector.ensureFolder({ id: null, name: "Inboxa/FYI" });

    const result = await processInbox(USER, "en", deps);

    expect(result.failed).toBe(0);
    const fyi = (await store.ensureFolders(USER)).find(
      (c) => c.key === "fyi",
    );
    expect(fyi?.externalId).toBe(old.id);
  });

  test("the classifier gets the profile language", async () => {
    const { classifier, deps } = setup([mail("a")]);
    await processInbox(USER, "es", deps);
    expect(classifier.languages).toEqual(["es"]);
  });

  test("moves what was classified with high confidence", async () => {
    const { connector, deps } = setup([mail("news1")]);
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("news1")).toEqual([
      labelIdOf(connector, "Inboxa/Newsletters & promotions"),
    ]);
    expect(result).toMatchObject({ processed: 1, moved: 1, uncertain: 0, failed: 0 });
  });

  test("action required never leaves the inbox, even with high confidence", async () => {
    const { connector, deps } = setup([mail("action1")]);
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("action1")).toEqual([
      "INBOX",
      labelIdOf(connector, "Inboxa/Action required"),
    ]);
    expect(result).toMatchObject({ moved: 0, uncertain: 0 });
  });

  test("a personal email is labeled and does not leave the inbox, even with high confidence", async () => {
    const classifier = classifierBySubject({ cv: classifiedAs("personal") });
    const { connector, deps } = setup([mail("cv")], classifier);
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("cv")).toEqual(["INBOX", labelIdOf(connector, "Inboxa/Personal")]);
    expect(result).toMatchObject({ moved: 0, uncertain: 0, byFolder: { personal: 1 } });
  });

  describe("personal senders", () => {
    const fromMili = (id: string) => mail(id, { from: "Milagros <Mili@gmail.com>" });

    async function withSenders(mails: Mail[], classifier = classifierBySubject()) {
      const base = setup(mails, classifier);
      const senders = new InMemorySenderStore();
      await senders.add(USER, "mili@gmail.com");
      return { ...base, senders, deps: { ...base.deps, senders } };
    }

    test("an email from the list goes to Personal and stays in the inbox, whatever the AI said", async () => {
      const { connector, store, deps } = await withSenders([fromMili("cv")]);
      const result = await processInbox(USER, "en", deps);
      expect(connector.foldersOf("cv")).toEqual(["INBOX", labelIdOf(connector, "Inboxa/Personal")]);
      expect(result.byFolder).toEqual({ personal: 1 });
      const personalFolder = (await store.ensureFolders(USER)).find(
        (c) => c.key === "personal",
      )!;
      expect(store.records[0]).toMatchObject({ folderId: personalFolder.id, confidence: "high" });
    });

    test("if the AI says action_required, the AI wins", async () => {
      const { connector, deps } = await withSenders([fromMili("action-cv")]);
      await processInbox(USER, "en", deps);
      expect(connector.foldersOf("action-cv")).toEqual([
        "INBOX",
        labelIdOf(connector, "Inboxa/Action required"),
      ]);
    });

    test("the list is read only once per run", async () => {
      const { senders, deps } = await withSenders([fromMili("a"), fromMili("b"), mail("news1")]);
      const list = vi.spyOn(senders, "list");
      await processInbox(USER, "en", deps);
      expect(list).toHaveBeenCalledTimes(1);
    });

    test("without a sender store, everything works as before", async () => {
      const { connector, deps } = setup([fromMili("news2")]);
      await processInbox(USER, "en", deps);
      expect(connector.foldersOf("news2")).toEqual([
        labelIdOf(connector, "Inboxa/Newsletters & promotions"),
      ]);
    });
  });

  test("medium confidence stays in the inbox with the label", async () => {
    const { connector, deps } = setup(
      [mail("unsure")],
      classifierBySubject({ unsure: classifiedAs("admin", "medium") }),
    );
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("unsure")).toEqual([
      "INBOX",
      labelIdOf(connector, "Inboxa/Admin"),
    ]);
    expect(result).toMatchObject({ processed: 1, moved: 0, uncertain: 1 });
    expect(result.byFolder).toEqual({});
  });

  describe("inactive folders", () => {
    async function withNewslettersOff(mails: Mail[]) {
      const ctx = setup(mails);
      await ctx.store.saveFolderSettings(USER, [
        { key: "newsletters", active: false, staysInInbox: false },
      ]);
      return ctx;
    }

    test("an email classified into an inactive folder is left untouched", async () => {
      const { connector, store, deps } = await withNewslettersOff([mail("news1")]);
      await processInbox(USER, "en", deps);
      expect(connector.foldersOf("news1")).toEqual(["INBOX"]);
      expect(store.records[0]).toMatchObject({ mailId: "news1", folderId: null, moved: false });
    });

    test("an email in an inactive folder is neither uncertain nor in the summary", async () => {
      const { deps } = await withNewslettersOff([mail("news1"), mail("fyi1")]);
      const result = await processInbox(USER, "en", deps);
      expect(result).toMatchObject({ processed: 2, uncertain: 0, moved: 1 });
      expect(result.mails.map((m) => m.mailId)).toEqual(["fyi1"]);
    });

    test("the AI still receives the 7 folders when one is off", async () => {
      const { classifier, deps } = await withNewslettersOff([mail("news1")]);
      await processInbox(USER, "en", deps);
      expect(classifier.folderKeys[0]).toEqual([
        "action_required",
        "to_reply",
        "fyi",
        "admin",
        "notifications",
        "newsletters",
        "personal",
      ]);
    });

    test("turning a folder back on reuses its label and sorts into it again", async () => {
      const { connector, store, deps } = setup([]);
      await processInbox(USER, "en", deps);
      const label = labelIdOf(connector, "Inboxa/Newsletters & promotions");
      await store.saveFolderSettings(USER, [{ key: "newsletters", active: false, staysInInbox: false }]);
      await processInbox(USER, "en", deps);
      await store.saveFolderSettings(USER, [{ key: "newsletters", active: true, staysInInbox: false }]);
      connector.receive(mail("news1"));
      await processInbox(USER, "en", deps);
      expect(connector.folders().filter((c) => c.name === "Inboxa/Newsletters & promotions")).toHaveLength(1);
      expect(connector.foldersOf("news1")).toEqual([label]);
    });

    test("labels are created only for active folders", async () => {
      const { connector, deps } = await withNewslettersOff([]);
      await processInbox(USER, "en", deps);
      const names = connector.folders().map((c) => c.name);
      expect(names).toHaveLength(6);
      expect(names).not.toContain("Inboxa/Newsletters & promotions");
    });
  });

  test("a null folder does not touch Gmail and is saved as uncertain", async () => {
    const { connector, store, deps } = setup(
      [mail("odd")],
      classifierBySubject({ odd: classifiedAs(null, "low") }),
    );
    const result = await processInbox(USER, "en", deps);
    expect(connector.foldersOf("odd")).toEqual(["INBOX"]);
    expect(store.records).toHaveLength(1);
    expect(store.records[0]).toMatchObject({ mailId: "odd", folderId: null, moved: false });
    expect(result.uncertain).toBe(1);
  });

  test("a personal thread does not leave the inbox even if the new message is a promo", async () => {
    const { connector, store, deps } = setup([mail("news3", { threadId: "familia" })]);
    const folders = await store.ensureFolders(USER);
    await store.saveProcessed(USER, {
      mailId: "viejo-familia",
      threadId: "familia",
      folderId: folders.find((c) => c.key === "personal")!.id,
      confidence: "high",
      ask: "",
      deadline: null,
      moved: false,
      sender: "x",
      subject: "x",
      receivedAt: hoursAgo(100),
      link: "https://mail.test/old",
    });

    const result = await processInbox(USER, "en", deps);

    expect(connector.foldersOf("news3")).toContain("INBOX");
    expect(result.moved).toBe(0);
  });

  test("a thread that was action_required before does not leave the inbox", async () => {
    const { connector, store, deps } = setup([mail("news2", { threadId: "h1" })]);
    const folders = await store.ensureFolders(USER);
    await store.saveProcessed(USER, {
      mailId: "viejo",
      threadId: "h1",
      folderId: folders.find((c) => c.key === "action_required")!.id,
      confidence: "high",
      ask: "Aprobar",
      deadline: null,
      moved: false,
      sender: "x",
      subject: "x",
      receivedAt: hoursAgo(100),
      link: "https://mail.test/old",
    });

    await processInbox(USER, "en", deps);

    expect(connector.foldersOf("news2")).toContain("INBOX");
  });

  test("several messages of the same thread: only the newest is classified", async () => {
    const { classifier, store, deps } = setup([
      mail("viejo", { threadId: "h1", date: hoursAgo(5) }),
      mail("nuevo", { threadId: "h1", date: hoursAgo(2) }),
    ]);
    await processInbox(USER, "en", deps);
    expect(classifier.calls.map((m) => m.subject)).toEqual(["nuevo"]);
    expect(store.records.map((r) => r.mailId)).toEqual(["nuevo"]);
  });

  test("a second run does not classify again", async () => {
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

  test("ignores emails outside the 72 h window", async () => {
    const { classifier, deps } = setup([
      mail("viejo", { date: hoursAgo(73) }),
      mail("nuevo", { date: hoursAgo(71) }),
    ]);
    await processInbox(USER, "en", deps);
    expect(classifier.calls.map((m) => m.subject)).toEqual(["nuevo"]);
  });

  test("if an email fails, the others go on and the failed one is retried", async () => {
    let healthy = false;
    const classifier = new FakeClassifier((m) => {
      if (m.subject === "b" && !healthy) throw new Error("529");
      return classifiedAs("fyi");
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

  test("AiConfigurationError stops the run", async () => {
    const { deps } = setup(
      [mail("a"), mail("b")],
      new FakeClassifier(() => {
        throw new AiConfigurationError("no model");
      }),
    );
    await expect(processInbox(USER, "en", deps)).rejects.toBeInstanceOf(
      AiConfigurationError,
    );
  });

  test("if the first email shows a configuration error, the others are not tried", async () => {
    const classifier = new FakeClassifier(() => {
      throw new AiConfigurationError("invalid key");
    });
    const { deps } = setup([mail("a"), mail("b"), mail("c")], classifier);
    await expect(processInbox(USER, "en", deps)).rejects.toBeInstanceOf(
      AiConfigurationError,
    );
    expect(classifier.calls).toHaveLength(1);
  });

    test("a label deleted by hand is created again", async () => {
    const { connector, store, deps } = setup([]);
    await processInbox(USER, "en", deps);
    const oldId = labelIdOf(connector, "Inboxa/FYI");
    connector.deleteFolder(oldId);

    await processInbox(USER, "en", deps);

    const newId = labelIdOf(connector, "Inboxa/FYI");
    expect(newId).not.toBe(oldId);
    const saved = (await store.ensureFolders(USER)).find(
      (c) => c.key === "fyi",
    );
    expect(saved?.externalId).toBe(newId);
  });

  test("the first email is classified before the rest", async () => {
    const events: string[] = [];
    const classifier = new FakeClassifier(async (m) => {
      events.push(`inicio ${m.subject}`);
      await new Promise((r) => setTimeout(r, 5));
      events.push(`fin ${m.subject}`);
      return classifiedAs("fyi");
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

  test("byFolder counts by key", async () => {
    const { deps } = setup([mail("news1"), mail("news2"), mail("action1"), mail("info")]);
    const result = await processInbox(USER, "en", deps);
    expect(result.byFolder).toEqual({
      newsletters: 2,
      action_required: 1,
      fyi: 1,
    });
    expect(result).toMatchObject({ processed: 4, moved: 3, uncertain: 0 });
  });

  test("the saved record keeps the email's link", async () => {
    const { store, deps } = setup([mail("news1")]);
    await processInbox(USER, "en", deps);
    expect(store.records[0].link).toBe("https://mail.test/h-news1");
  });

  test("saves sender, subject, date and what it asks, without the body", async () => {
    const { store, deps } = setup(
      [mail("action1")],
      classifierBySubject({
        action1: { folder: "action_required", confidence: "high", ask: "Aprobar", deadline: "hoy" },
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

  describe("emails of the run", () => {
    test("returns each saved email with its classification and its link", async () => {
      const classifier = new FakeClassifier((m) =>
        m.subject === "action"
          ? { folder: "action_required", confidence: "medium", ask: "Aprobar", deadline: "viernes" }
          : classifiedAs("fyi"),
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
          folder: "action_required",
          confidence: "medium",
          ask: "Aprobar",
          deadline: "viernes",
          link: "https://mail.test/h-action",
        },
        {
          mailId: "info",
          sender: "Boletín <b@x.com>",
          subject: "info",
          folder: "fyi",
          confidence: "high",
          ask: "",
          deadline: null,
          link: "https://mail.test/h-info",
        },
      ]);
    });

    test("an email that failed does not show up", async () => {
      const classifier = new FakeClassifier((m) => {
        if (m.subject === "b") throw new Error("529");
        return classifiedAs("fyi");
      });
      const { deps } = setup(
        [mail("a", { date: hoursAgo(2) }), mail("b", { date: hoursAgo(1) })],
        classifier,
      );

      const result = await processInbox(USER, "en", deps);

      expect(result.mails.map((m) => m.mailId)).toEqual(["a"]);
    });

    test("with nothing pending, the list is empty", async () => {
      const { deps } = setup([]);
      expect((await processInbox(USER, "en", deps)).mails).toEqual([]);
    });
  });
});
