import { beforeEach, describe, expect, it, vi } from "vitest";
import { MailConnectionError } from "@/lib/mail/types";
import { AiConfigurationError } from "@/lib/ai/classifier";
import { textsFor } from "@/lib/i18n/texts";

const session = vi.hoisted(() => ({ verifySession: vi.fn() }));
const createMock = vi.hoisted(() => ({ processUserInbox: vi.fn() }));
const language = vi.hoisted(() => ({ getLanguage: vi.fn() }));
const cache = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock("@/lib/auth/session", () => session);
vi.mock("@/lib/processing/create", () => createMock);
vi.mock("@/lib/i18n/server", () => language);
vi.mock("next/cache", () => cache);

const { processNow } = await import("./actions");

const run = (summary: "delivered" | "no-mails" | "failed") => ({
  processing: {
    processed: 1,
    moved: 1,
    uncertain: 0,
    failed: 0,
    byFolder: { admin: 1 },
    mails: [],
  },
  summary,
});

describe("processNow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.verifySession.mockResolvedValue({
      user: { id: "u1", language: "es", timeZone: "America/Argentina/Buenos_Aires" },
    });
    language.getLanguage.mockResolvedValue("en");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("processes in the profile language and answers in the interface language", async () => {
    createMock.processUserInbox.mockResolvedValue(run("delivered"));

    expect(await processNow()).toEqual({ status: "ok", message: "Sorted 1 email: 1 Admin" });
    expect(createMock.processUserInbox).toHaveBeenCalledWith(
      { id: "u1", timeZone: "America/Argentina/Buenos_Aires" },
      "es",
    );
  });

  it("after processing, refreshes the page so the list does not show what was moved", async () => {
    createMock.processUserInbox.mockResolvedValue(run("delivered"));
    await processNow();
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("if the summary could not be delivered, says so without saying everything failed", async () => {
    createMock.processUserInbox.mockResolvedValue(run("failed"));

    expect(await processNow()).toEqual({
      status: "ok",
      message: `Sorted 1 email: 1 Admin. ${textsFor("en").summary.couldNotDeliver}`,
    });
  });

  it("if it fails, it does not refresh", async () => {
    createMock.processUserInbox.mockRejectedValue(new Error("500"));
    await processNow();
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("with no mail connected, asks to connect it", async () => {
    createMock.processUserInbox.mockResolvedValue(null);
    expect(await processNow()).toEqual({ status: "reconnect" });
  });

  it("MailConnectionError → reconnect", async () => {
    createMock.processUserInbox.mockRejectedValue(new MailConnectionError("revoked"));
    expect(await processNow()).toEqual({ status: "reconnect" });
  });

  it("AiConfigurationError → configuration error, without the internal details", async () => {
    createMock.processUserInbox.mockRejectedValue(
      new AiConfigurationError("Missing CLAUDE_CLASSIFICATION_MODEL"),
    );
    expect(await processNow()).toEqual({
      status: "error",
      message: textsFor("en").processNow.configError,
    });
  });

  it("any other error → generic error", async () => {
    createMock.processUserInbox.mockRejectedValue(new Error("Gmail answered 500"));
    expect(await processNow()).toEqual({
      status: "error",
      message: textsFor("en").processNow.genericError,
    });
  });
});
