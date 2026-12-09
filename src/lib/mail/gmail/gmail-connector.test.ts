import { beforeEach, describe, expect, test, vi } from "vitest";
import { MailConnectionError } from "../types";
import { GmailConnector } from "./gmail-connector";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Minimal API message, with the date in seconds so it reads easily. */
const message = (id: string, seconds: number) => ({
  id,
  threadId: `h-${id}`,
  labelIds: ["INBOX"],
  snippet: `snippet ${id}`,
  internalDate: String(seconds * 1000),
  payload: { headers: [{ name: "Subject", value: `Asunto ${id}` }] },
});

let fakeFetch: ReturnType<typeof vi.fn<typeof fetch>>;
let getToken: ReturnType<typeof vi.fn<() => Promise<string>>>;
let connector: GmailConnector;

beforeEach(() => {
  fakeFetch = vi.fn<typeof fetch>();
  getToken = vi.fn(async () => "test-token");
  connector = new GmailConnector({ getToken, fetch: fakeFetch, email: "yo@x.com" });
});

/** URL and options of request number `n` (from 0). */
function request(n: number) {
  const [url, init] = fakeFetch.mock.calls[n];
  return { url: new URL(String(url)), init: init ?? {} };
}

describe("listMailsSince", () => {
  test("searches the inbox since the date and fetches each email's details", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }, { id: "b" }] }))
      .mockResolvedValueOnce(json(message("a", 100)))
      .mockResolvedValueOnce(json(message("b", 200)));

    const mails = await connector.listMailsSince(new Date(50_500));

    const listing = request(0).url;
    expect(listing.pathname).toBe("/gmail/v1/users/me/messages");
    // 50,500 ms → 50 seconds (Gmail uses seconds).
    expect(listing.searchParams.get("q")).toBe("in:inbox after:50");
    expect(request(1).url.href).toBe(`${API}/messages/a?format=full`);
    // Most recent first.
    expect(mails.map((m) => m.id)).toEqual(["b", "a"]);
    expect(mails[0].subject).toBe("Asunto b");
  });

  test("follows the pages to the end", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json({ messages: [{ id: "b" }] }))
      .mockResolvedValueOnce(json(message("a", 1)))
      .mockResolvedValueOnce(json(message("b", 2)));

    const mails = await connector.listMailsSince(new Date(0));

    expect(request(1).url.searchParams.get("pageToken")).toBe("p2");
    expect(mails).toHaveLength(2);
  });

  test("respects the limit: asks for no more pages or details", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }, { id: "b" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json(message("a", 1)))
      .mockResolvedValueOnce(json(message("b", 2)));

    const mails = await connector.listMailsSince(new Date(0), { limit: 2 });

    expect(request(0).url.searchParams.get("maxResults")).toBe("2");
    expect(fakeFetch).toHaveBeenCalledTimes(3);
    expect(mails).toHaveLength(2);
  });

  test("with no new emails returns an empty list", async () => {
    fakeFetch.mockResolvedValueOnce(json({ resultSizeEstimate: 0 }));
    expect(await connector.listMailsSince(new Date())).toEqual([]);
  });

  test("sends the token on every request", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }] }))
      .mockResolvedValueOnce(json(message("a", 1)));

    await connector.listMailsSince(new Date(0));

    // It is asked from the provider on every call: that way a renewed token is used right away.
    expect(getToken).toHaveBeenCalledTimes(2);
    expect(new Headers(request(0).init.headers).get("Authorization")).toBe(
      "Bearer test-token",
    );
  });
});

describe("by thread", () => {
  test("moveThreadToFolder calls threads/{id}/modify", async () => {
    fakeFetch.mockResolvedValueOnce(json({ id: "h/1" }));

    await connector.moveThreadToFolder("h/1", "Label_9");

    const { url, init } = request(0);
    expect(url.href).toBe(`${API}/threads/h%2F1/modify`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      addLabelIds: ["Label_9"],
      removeLabelIds: ["INBOX"],
    });
  });

  test("tagThreadWithFolder does not remove INBOX", async () => {
    fakeFetch.mockResolvedValueOnce(json({ id: "h1" }));

    await connector.tagThreadWithFolder("h1", "Label_9");

    const { url, init } = request(0);
    expect(url.href).toBe(`${API}/threads/h1/modify`);
    expect(JSON.parse(String(init.body))).toEqual({ addLabelIds: ["Label_9"] });
  });
});

describe("ensureFolder", () => {
  test("ensureFolder renames with labels.patch", async () => {
    fakeFetch
      .mockResolvedValueOnce(
        json({ labels: [{ id: "Label_9", name: "Inboxa/Informativo" }] }),
      )
      .mockResolvedValueOnce(json({ id: "Label_9", name: "Inboxa/Informational" }));

    expect(
      await connector.ensureFolder({ id: "Label_9", name: "Inboxa/Informational" }),
    ).toEqual({ id: "Label_9", name: "Inboxa/Informational" });

    expect(fakeFetch).toHaveBeenCalledTimes(2);
    const { url, init } = request(1);
    expect(url.href).toBe(`${API}/labels/Label_9`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Inboxa/Informational" });
  });

  test("ensureFolder with the same name writes nothing", async () => {
    fakeFetch.mockResolvedValueOnce(
      json({ labels: [{ id: "Label_9", name: "Inboxa/FYI" }] }),
    );

    expect(
      await connector.ensureFolder({ id: "Label_9", name: "Inboxa/FYI" }),
    ).toEqual({ id: "Label_9", name: "Inboxa/FYI" });
    expect(fakeFetch).toHaveBeenCalledTimes(1);
    expect(request(0).init.method ?? "GET").toBe("GET");
  });

  test("if another label already has the new name, adopts that one instead of renaming", async () => {
    fakeFetch.mockResolvedValueOnce(
      json({
        labels: [
          { id: "Label_9", name: "Inboxa/Informativo" },
          { id: "Label_3", name: "inboxa/fyi" },
        ],
      }),
    );

    expect(
      await connector.ensureFolder({ id: "Label_9", name: "Inboxa/FYI" }),
    ).toEqual({ id: "Label_3", name: "inboxa/fyi" });
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });

  test("if creating clashes with another run (409), reads again and returns the existing one", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ labels: [] }))
      .mockResolvedValueOnce(
        json({ error: { status: "ALREADY_EXISTS", errors: [{ reason: "duplicate" }] } }, 409),
      )
      .mockResolvedValueOnce(json({ labels: [{ id: "Label_4", name: "Clientes" }] }));

    expect(await connector.ensureFolder({ id: null, name: "Clientes" })).toEqual({
      id: "Label_4",
      name: "Clientes",
    });
  });

  describe("ensureFolder with a missing id looks up by name or creates", () => {
    test("if it already exists by name (case-insensitive), returns it without creating another", async () => {
      fakeFetch.mockResolvedValueOnce(
        json({ labels: [{ id: "Label_1", name: "Facturas" }] }),
      );

      expect(
        await connector.ensureFolder({ id: "Label_borrada", name: "facturas" }),
      ).toEqual({ id: "Label_1", name: "Facturas" });
      expect(fakeFetch).toHaveBeenCalledTimes(1);
    });

    test("if it does not exist, creates it visible", async () => {
      fakeFetch
        .mockResolvedValueOnce(json({ labels: [{ id: "INBOX", name: "INBOX" }] }))
        .mockResolvedValueOnce(json({ id: "Label_9", name: "Clientes" }));

      expect(await connector.ensureFolder({ id: null, name: "Clientes" })).toEqual({
        id: "Label_9",
        name: "Clientes",
      });
      const { url, init } = request(1);
      expect(url.href).toBe(`${API}/labels`);
      expect(init.method).toBe("POST");
      expect(JSON.parse(String(init.body))).toMatchObject({
        name: "Clientes",
        labelListVisibility: "labelShow",
      });
    });
  });
});

describe("errors", () => {
  const googleError = (status: number, reason: string) =>
    json({ error: { code: status, errors: [{ reason }] } }, status);

  test("401 → must reconnect", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(401, "authError"));
    await expect(connector.ensureFolder({ id: null, name: "X" })).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });

  test("403 for a missing permission → must reconnect", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(403, "insufficientPermissions"));
    await expect(connector.ensureFolder({ id: null, name: "X" })).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });

  test("403 for a disabled API → plain error: it is our configuration, reconnecting does not help", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(403, "accessNotConfigured"));
    const error = await connector.ensureFolder({ id: null, name: "X" }).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(MailConnectionError);
    expect(String(error)).toMatch(/accessNotConfigured/);
  });

  test("403 for a usage limit → plain error (retrying later helps)", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(403, "userRateLimitExceeded"));
    const error = await connector.ensureFolder({ id: null, name: "X" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(MailConnectionError);
    expect(String(error)).toMatch(/userRateLimitExceeded/);
  });

  test("500 → plain error with the code", async () => {
    fakeFetch.mockResolvedValueOnce(new Response("down", { status: 500 }));
    await expect(connector.ensureFolder({ id: null, name: "X" })).rejects.toThrow(/500/);
  });
});

describe("link of each email", () => {
  test("opens the thread in Gmail with the user's account", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }] }))
      .mockResolvedValueOnce(json(message("a", 1)));

    const [mail] = await connector.listMailsSince(new Date(0));

    expect(mail.link).toBe("https://mail.google.com/mail/?authuser=yo%40x.com#all/h-a");
  });

  test("without an email, asks the profile for it only once", async () => {
    const noEmail = new GmailConnector({ getToken, fetch: fakeFetch });
    fakeFetch.mockImplementation(async (url) => {
      const path = new URL(String(url)).pathname;
      if (path.endsWith("/profile")) return json({ emailAddress: "otra@x.com" });
      if (path.endsWith("/messages")) return json({ messages: [{ id: "a" }] });
      return json(message("a", 1));
    });

    await noEmail.listMailsSince(new Date(0));
    const [mail] = await noEmail.listMailsSince(new Date(0));

    expect(mail.link).toContain("authuser=otra%40x.com");
    const profiles = fakeFetch.mock.calls.filter(([url]) => String(url).endsWith("/profile"));
    expect(profiles).toHaveLength(1);
  });
});

describe("insertIntoInbox", () => {
  const summary = {
    subject: "Inboxa — 1 para hacer hoy",
    text: "Requiere acción",
    html: "<p>Requiere acción</p>",
    folderId: "Label_9",
  };

  test("inserts (does not send) an unread email in the inbox, with the label", async () => {
    fakeFetch.mockResolvedValueOnce(json({ id: "inserted-1" }));

    const id = await connector.insertIntoInbox(summary);

    expect(id).toBe("inserted-1");
    const { url, init } = request(0);
    // messages.insert is a POST to /messages (there is no /insert in the URL).
    expect(url.href).toBe(`${API}/messages`);
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body));
    expect(body.labelIds).toEqual(["INBOX", "UNREAD", "Label_9"]);
    // base64url: no "+", "/" or "=" padding.
    expect(body.raw).toMatch(/^[A-Za-z0-9_-]+$/);
    const mime = Buffer.from(body.raw, "base64url").toString("utf8");
    expect(mime).toContain("From: Inboxa <yo@x.com>");
    expect(mime).toContain("To: Inboxa <yo@x.com>");
    expect(fakeFetch.mock.calls.some(([u]) => String(u).includes("/send"))).toBe(false);
  });

  test("a 401 asks to reconnect, like in the other methods", async () => {
    fakeFetch.mockResolvedValueOnce(json({ error: { status: "UNAUTHENTICATED" } }, 401));

    await expect(connector.insertIntoInbox(summary)).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });
});

describe("listMailsSince with archived emails", () => {
  test("searches the whole mailbox except sent, drafts, spam and trash", async () => {
    fakeFetch.mockResolvedValueOnce(json({}));

    await connector.listMailsSince(new Date(50_500), { includeArchived: true });

    expect(request(0).url.searchParams.get("q")).toBe(
      "-in:sent -in:drafts -in:spam -in:trash after:50",
    );
  });
});
