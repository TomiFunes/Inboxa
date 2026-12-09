import { beforeEach, describe, expect, test, vi } from "vitest";
import { MailConnectionError } from "../types";
import { GmailConnector } from "./gmail-connector";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Mensaje mínimo de la API, con fecha en segundos para leerlo fácil. */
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
  getToken = vi.fn(async () => "token-de-prueba");
  connector = new GmailConnector({ getToken, fetch: fakeFetch, email: "yo@x.com" });
});

/** URL y opciones del pedido número `n` (desde 0). */
function request(n: number) {
  const [url, init] = fakeFetch.mock.calls[n];
  return { url: new URL(String(url)), init: init ?? {} };
}

describe("listarMailsDesde", () => {
  test("busca en la bandeja desde la fecha y trae el detalle de cada mail", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }, { id: "b" }] }))
      .mockResolvedValueOnce(json(message("a", 100)))
      .mockResolvedValueOnce(json(message("b", 200)));

    const mails = await connector.listMailsSince(new Date(50_500));

    const listing = request(0).url;
    expect(listing.pathname).toBe("/gmail/v1/users/me/messages");
    // 50.500 ms → 50 segundos (Gmail usa segundos).
    expect(listing.searchParams.get("q")).toBe("in:inbox after:50");
    expect(request(1).url.href).toBe(`${API}/messages/a?format=full`);
    // Más recientes primero.
    expect(mails.map((m) => m.id)).toEqual(["b", "a"]);
    expect(mails[0].subject).toBe("Asunto b");
  });

  test("sigue las páginas hasta el final", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json({ messages: [{ id: "b" }] }))
      .mockResolvedValueOnce(json(message("a", 1)))
      .mockResolvedValueOnce(json(message("b", 2)));

    const mails = await connector.listMailsSince(new Date(0));

    expect(request(1).url.searchParams.get("pageToken")).toBe("p2");
    expect(mails).toHaveLength(2);
  });

  test("respeta el límite: no pide más páginas ni más detalles", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }, { id: "b" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json(message("a", 1)))
      .mockResolvedValueOnce(json(message("b", 2)));

    const mails = await connector.listMailsSince(new Date(0), { limit: 2 });

    expect(request(0).url.searchParams.get("maxResults")).toBe("2");
    expect(fakeFetch).toHaveBeenCalledTimes(3);
    expect(mails).toHaveLength(2);
  });

  test("sin mails nuevos devuelve una lista vacía", async () => {
    fakeFetch.mockResolvedValueOnce(json({ resultSizeEstimate: 0 }));
    expect(await connector.listMailsSince(new Date())).toEqual([]);
  });

  test("manda el token en cada pedido", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }] }))
      .mockResolvedValueOnce(json(message("a", 1)));

    await connector.listMailsSince(new Date(0));

    // Se pide al proveedor en cada llamada: así un token renovado se usa al toque.
    expect(getToken).toHaveBeenCalledTimes(2);
    expect(new Headers(request(0).init.headers).get("Authorization")).toBe(
      "Bearer token-de-prueba",
    );
  });
});

describe("por conversación", () => {
  test("moverConversacionACarpeta llama a threads/{id}/modify", async () => {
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

  test("marcarConversacionConCarpeta no quita INBOX", async () => {
    fakeFetch.mockResolvedValueOnce(json({ id: "h1" }));

    await connector.tagThreadWithFolder("h1", "Label_9");

    const { url, init } = request(0);
    expect(url.href).toBe(`${API}/threads/h1/modify`);
    expect(JSON.parse(String(init.body))).toEqual({ addLabelIds: ["Label_9"] });
  });
});

describe("asegurarCarpeta", () => {
  test("asegurarCarpeta renombra con labels.patch", async () => {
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

  test("asegurarCarpeta con el mismo nombre no escribe nada", async () => {
    fakeFetch.mockResolvedValueOnce(
      json({ labels: [{ id: "Label_9", name: "Inboxa/FYI" }] }),
    );

    expect(
      await connector.ensureFolder({ id: "Label_9", name: "Inboxa/FYI" }),
    ).toEqual({ id: "Label_9", name: "Inboxa/FYI" });
    expect(fakeFetch).toHaveBeenCalledTimes(1);
    expect(request(0).init.method ?? "GET").toBe("GET");
  });

  test("si otra etiqueta ya tiene el nombre nuevo, adopta esa en vez de renombrar", async () => {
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

  test("si crear choca con otra corrida (409), relee y devuelve la existente", async () => {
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

  describe("asegurarCarpeta con id inexistente busca por nombre o crea", () => {
    test("si ya existe por nombre (sin importar mayúsculas), la devuelve sin crear otra", async () => {
      fakeFetch.mockResolvedValueOnce(
        json({ labels: [{ id: "Label_1", name: "Facturas" }] }),
      );

      expect(
        await connector.ensureFolder({ id: "Label_borrada", name: "facturas" }),
      ).toEqual({ id: "Label_1", name: "Facturas" });
      expect(fakeFetch).toHaveBeenCalledTimes(1);
    });

    test("si no existe, la crea visible", async () => {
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

describe("errores", () => {
  const googleError = (status: number, reason: string) =>
    json({ error: { code: status, errors: [{ reason }] } }, status);

  test("401 → hay que volver a conectar", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(401, "authError"));
    await expect(connector.ensureFolder({ id: null, name: "X" })).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });

  test("403 por permiso faltante → hay que volver a conectar", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(403, "insufficientPermissions"));
    await expect(connector.ensureFolder({ id: null, name: "X" })).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });

  test("403 por API deshabilitada → error común: es configuración nuestra, reconectar no sirve", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(403, "accessNotConfigured"));
    const error = await connector.ensureFolder({ id: null, name: "X" }).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(MailConnectionError);
    expect(String(error)).toMatch(/accessNotConfigured/);
  });

  test("403 por límite de uso → error común (reintentar más tarde sirve)", async () => {
    fakeFetch.mockResolvedValueOnce(googleError(403, "userRateLimitExceeded"));
    const error = await connector.ensureFolder({ id: null, name: "X" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(MailConnectionError);
    expect(String(error)).toMatch(/userRateLimitExceeded/);
  });

  test("500 → error común con el código", async () => {
    fakeFetch.mockResolvedValueOnce(new Response("caído", { status: 500 }));
    await expect(connector.ensureFolder({ id: null, name: "X" })).rejects.toThrow(/500/);
  });
});

describe("enlace de cada mail", () => {
  test("abre la conversación en Gmail con la cuenta del usuario", async () => {
    fakeFetch
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }] }))
      .mockResolvedValueOnce(json(message("a", 1)));

    const [mail] = await connector.listMailsSince(new Date(0));

    expect(mail.link).toBe("https://mail.google.com/mail/?authuser=yo%40x.com#all/h-a");
  });

  test("sin email, lo pide al perfil una sola vez", async () => {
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

describe("insertarEnBandeja", () => {
  const summary = {
    subject: "Inboxa — 1 para hacer hoy",
    text: "Requiere acción",
    html: "<p>Requiere acción</p>",
    folderId: "Label_9",
  };

  test("inserta (no envía) un mail sin leer en la bandeja, con la etiqueta", async () => {
    fakeFetch.mockResolvedValueOnce(json({ id: "insertado-1" }));

    const id = await connector.insertIntoInbox(summary);

    expect(id).toBe("insertado-1");
    const { url, init } = request(0);
    // messages.insert es POST a /messages (no hay /insert en la URL).
    expect(url.href).toBe(`${API}/messages`);
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body));
    expect(body.labelIds).toEqual(["INBOX", "UNREAD", "Label_9"]);
    // base64url: sin "+", "/" ni relleno "=".
    expect(body.raw).toMatch(/^[A-Za-z0-9_-]+$/);
    const mime = Buffer.from(body.raw, "base64url").toString("utf8");
    expect(mime).toContain("From: Inboxa <yo@x.com>");
    expect(mime).toContain("To: Inboxa <yo@x.com>");
    expect(fakeFetch.mock.calls.some(([u]) => String(u).includes("/send"))).toBe(false);
  });

  test("un 401 pide reconectar, como en los demás métodos", async () => {
    fakeFetch.mockResolvedValueOnce(json({ error: { status: "UNAUTHENTICATED" } }, 401));

    await expect(connector.insertIntoInbox(summary)).rejects.toBeInstanceOf(
      MailConnectionError,
    );
  });
});

describe("listarMailsDesde con archivados", () => {
  test("busca en todo el buzón salvo enviados, borradores, spam y papelera", async () => {
    fakeFetch.mockResolvedValueOnce(json({}));

    await connector.listMailsSince(new Date(50_500), { includeArchived: true });

    expect(request(0).url.searchParams.get("q")).toBe(
      "-in:sent -in:drafts -in:spam -in:trash after:50",
    );
  });
});
