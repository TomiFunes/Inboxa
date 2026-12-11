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
      folder: "notifications",
      confidence: "high" as const,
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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("processAndSummarize", () => {
  test("with new emails, sorts and leaves the summary", async () => {
    const { connector, deps } = setup([mail("a")]);

    const r = await processAndSummarize(USER, "en", deps);

    expect(r.summary).toBe("delivered");
    expect(r.processing.processed).toBe(1);
    expect(connector.inserted()).toHaveLength(1);
  });

  test("the inserted summary is not processed again on the next run", async () => {
    const { connector, deps } = setup([mail("a")]);
    // The summary is inserted with the real time and the runs come after it.
    // The clock is frozen at NOW: with the real date, the sample email (NOW − 1 h)
    // falls out of the 72 h window a few days later and the test breaks by itself.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);

    await processAndSummarize(USER, "en", { ...deps, now: () => new Date(Date.now() + 60_000) });
    const second = await processAndSummarize(USER, "en", {
      ...deps,
      now: () => new Date(Date.now() + 120_000),
    });

    expect(second.summary).toBe("no-mails");
    expect(second.processing.processed).toBe(0);
    expect(connector.inserted()).toHaveLength(1);
    // And the summary is still in the inbox.
    expect(connector.foldersOf(connector.inserted()[0].id)).toContain("INBOX");
  });

  test("with no new emails, leaves no summary", async () => {
    const { connector, deps } = setup([]);

    const r = await processAndSummarize(USER, "en", deps);

    expect(r.summary).toBe("no-mails");
    expect(connector.inserted()).toEqual([]);
  });

  test("if the summary fails, the inbox is still sorted and the error does not propagate", async () => {
    const { connector, deps } = setup([mail("a")]);
    connector.insertIntoInbox = async () => {
      throw new Error("Gmail answered 500");
    };

    const r = await processAndSummarize(USER, "en", deps);

    expect(r.summary).toBe("failed");
    expect(r.processing.processed).toBe(1);
    expect(connector.foldersOf("a")).not.toContain("INBOX");
  });

  test("a connection error while processing does propagate", async () => {
    const { connector, deps } = setup([mail("a")]);
    connector.listMailsSince = async () => {
      throw new MailConnectionError("revoked");
    };

    await expect(processAndSummarize(USER, "en", deps)).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });
});
