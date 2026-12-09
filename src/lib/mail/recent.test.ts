import { describe, expect, test } from "vitest";
import { InMemoryConnector } from "./in-memory";
import { mailsFromLast24Hours } from "./recent";
import { MailConnectionError, type Mail, type MailConnector } from "./types";

const mail = (id: string, date: string): Mail => ({
  id,
  threadId: id,
  from: "ana@empresa.com",
  subject: id,
  date: new Date(date),
  snippet: "",
  bodyText: "",
  folders: ["INBOX"],
  link: `https://mail.test/${id}`,
});

const now = new Date("2026-12-07T12:00:00Z");

describe("mailsFromLast24Hours", () => {
  test("brings only the last day, respecting the limit", async () => {
    const connector = new InMemoryConnector([
      mail("hace-2-dias", "2026-12-05T12:00:00Z"),
      mail("ayer-tarde", "2026-12-06T18:00:00Z"),
      mail("hoy", "2026-12-07T09:00:00Z"),
      mail("hoy-temprano", "2026-12-07T07:00:00Z"),
    ]);

    const result = await mailsFromLast24Hours(connector, { now, limit: 2 });

    expect(result).toEqual({
      status: "ok",
      mails: [expect.objectContaining({ id: "hoy" }), expect.objectContaining({ id: "hoy-temprano" })],
    });
  });

  test("if the provider rejects the access, asks to reconnect", async () => {
    const broken: MailConnector = {
      listMailsSince: async () => {
        throw new MailConnectionError("revoked");
      },
      moveThreadToFolder: async () => {},
      tagThreadWithFolder: async () => {},
      ensureFolder: async () => ({ id: "x", name: "x" }),
      insertIntoInbox: async () => "x",
    };
    expect(await mailsFromLast24Hours(broken, { now })).toEqual({
      status: "reconnect",
    });
  });

  test("other errors are not hidden", async () => {
    const down: MailConnector = {
      listMailsSince: async () => {
        throw new Error("Gmail answered 500");
      },
      moveThreadToFolder: async () => {},
      tagThreadWithFolder: async () => {},
      ensureFolder: async () => ({ id: "x", name: "x" }),
      insertIntoInbox: async () => "x",
    };
    await expect(mailsFromLast24Hours(down, { now })).rejects.toThrow(/500/);
  });
});
