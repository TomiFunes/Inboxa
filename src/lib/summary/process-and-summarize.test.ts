import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { InMemoryConnector } from "@/lib/mail/in-memory";
import { MailConnectionError, type Mail } from "@/lib/mail/types";
import { FakeClassifier } from "@/lib/ai/classifier";
import { InMemoryProcessingStore } from "@/lib/processing/store";
import { InMemorySummaryStore } from "./store";
import { processAndSummarize } from "./process-and-summarize";

const USER = { id: "u1", timeZone: "America/Argentina/Buenos_Aires" };
const NOW = new Date("2026-12-08T12:00:00Z");

const mail = (id: string): Omit<Mail, "link"> => ({
  id,
  threadId: `h-${id}`,
  from: "Boletín <b@x.com>",
  subject: id,
  date: new Date(NOW.getTime() - 3_600_000),
  snippet: "",
  bodyText: "Hola",
  folders: ["INBOX"],
});

function setup(mails: Omit<Mail, "link">[]) {
  const connector = new InMemoryConnector(mails);
  const summaryStore = new InMemorySummaryStore();
  const deps = {
    connector,
    classifier: new FakeClassifier(() => ({
      folder: "notificaciones",
      confidence: "alta" as const,
      ask: "",
      deadline: null,
    })),
    store: new InMemoryProcessingStore(),
    summaryStore,
    now: () => NOW,
  };
  return { connector, summaryStore, deps };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("procesarYResumir", () => {
  test("con mails nuevos, ordena y deja el resumen", async () => {
    const { connector, deps } = setup([mail("a")]);

    const r = await processAndSummarize(USER, "en", deps);

    expect(r.summary).toBe("entregado");
    expect(r.processing.processed).toBe(1);
    expect(connector.inserted()).toHaveLength(1);
  });

  test("el resumen insertado no se vuelve a procesar en la corrida siguiente", async () => {
    const { connector, deps } = setup([mail("a")]);

    // El resumen se inserta con la hora real: las corridas van después.
    await processAndSummarize(USER, "en", { ...deps, now: () => new Date(Date.now() + 60_000) });
    const second = await processAndSummarize(USER, "en", {
      ...deps,
      now: () => new Date(Date.now() + 120_000),
    });

    expect(second.summary).toBe("sin-mails");
    expect(second.processing.processed).toBe(0);
    expect(connector.inserted()).toHaveLength(1);
    // Y el resumen sigue en la bandeja de entrada.
    expect(connector.foldersOf(connector.inserted()[0].id)).toContain("INBOX");
  });

  test("sin mails nuevos, no deja resumen", async () => {
    const { connector, deps } = setup([]);

    const r = await processAndSummarize(USER, "en", deps);

    expect(r.summary).toBe("sin-mails");
    expect(connector.inserted()).toEqual([]);
  });

  test("si falla el resumen, la bandeja igual queda ordenada y no se propaga", async () => {
    const { connector, deps } = setup([mail("a")]);
    connector.insertIntoInbox = async () => {
      throw new Error("Gmail respondió 500");
    };

    const r = await processAndSummarize(USER, "en", deps);

    expect(r.summary).toBe("fallo");
    expect(r.processing.processed).toBe(1);
    expect(connector.foldersOf("a")).not.toContain("INBOX");
  });

  test("un error de conexión al procesar sí se propaga", async () => {
    const { connector, deps } = setup([mail("a")]);
    connector.listMailsSince = async () => {
      throw new MailConnectionError("revocado");
    };

    await expect(processAndSummarize(USER, "en", deps)).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });
});
