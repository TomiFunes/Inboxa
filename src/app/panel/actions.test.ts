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

describe("procesarAhora", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.verifySession.mockResolvedValue({
      user: { id: "u1", language: "es", timeZone: "America/Argentina/Buenos_Aires" },
    });
    language.getLanguage.mockResolvedValue("en");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("procesa con el idioma del perfil y responde en el de la interfaz", async () => {
    createMock.processUserInbox.mockResolvedValue(run("delivered"));

    expect(await processNow()).toEqual({ status: "ok", message: "Sorted 1 email: 1 Admin" });
    expect(createMock.processUserInbox).toHaveBeenCalledWith(
      { id: "u1", timeZone: "America/Argentina/Buenos_Aires" },
      "es",
    );
  });

  it("después de procesar, refresca la página para que la lista no muestre lo movido", async () => {
    createMock.processUserInbox.mockResolvedValue(run("delivered"));
    await processNow();
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("si no se pudo dejar el resumen, lo avisa sin decir que todo falló", async () => {
    createMock.processUserInbox.mockResolvedValue(run("failed"));

    expect(await processNow()).toEqual({
      status: "ok",
      message: `Sorted 1 email: 1 Admin. ${textsFor("en").summary.couldNotDeliver}`,
    });
  });

  it("si falla, no refresca", async () => {
    createMock.processUserInbox.mockRejectedValue(new Error("500"));
    await processNow();
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("sin correo conectado, pide conectarlo", async () => {
    createMock.processUserInbox.mockResolvedValue(null);
    expect(await processNow()).toEqual({ status: "reconnect" });
  });

  it("ErrorDeConexionCorreo → reconectar", async () => {
    createMock.processUserInbox.mockRejectedValue(new MailConnectionError("revocado"));
    expect(await processNow()).toEqual({ status: "reconnect" });
  });

  it("ErrorDeConfiguracionIA → error de configuración, sin el detalle interno", async () => {
    createMock.processUserInbox.mockRejectedValue(
      new AiConfigurationError("Missing CLAUDE_CLASSIFICATION_MODEL"),
    );
    expect(await processNow()).toEqual({
      status: "error",
      message: textsFor("en").processNow.configError,
    });
  });

  it("cualquier otro error → error genérico", async () => {
    createMock.processUserInbox.mockRejectedValue(new Error("Gmail respondió 500"));
    expect(await processNow()).toEqual({
      status: "error",
      message: textsFor("en").processNow.genericError,
    });
  });
});
