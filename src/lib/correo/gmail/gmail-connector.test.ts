import { beforeEach, describe, expect, test, vi } from "vitest";
import { ErrorDeConexionCorreo } from "../tipos";
import { GmailConnector } from "./gmail-connector";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Mensaje mínimo de la API, con fecha en segundos para leerlo fácil. */
const mensaje = (id: string, segundos: number) => ({
  id,
  threadId: `h-${id}`,
  labelIds: ["INBOX"],
  snippet: `snippet ${id}`,
  internalDate: String(segundos * 1000),
  payload: { headers: [{ name: "Subject", value: `Asunto ${id}` }] },
});

let fetchFalso: ReturnType<typeof vi.fn<typeof fetch>>;
let obtenerToken: ReturnType<typeof vi.fn<() => Promise<string>>>;
let conector: GmailConnector;

beforeEach(() => {
  fetchFalso = vi.fn<typeof fetch>();
  obtenerToken = vi.fn(async () => "token-de-prueba");
  conector = new GmailConnector({ obtenerToken, fetch: fetchFalso, email: "yo@x.com" });
});

/** URL y opciones del pedido número `n` (desde 0). */
function pedido(n: number) {
  const [url, init] = fetchFalso.mock.calls[n];
  return { url: new URL(String(url)), init: init ?? {} };
}

describe("listarMailsDesde", () => {
  test("busca en la bandeja desde la fecha y trae el detalle de cada mail", async () => {
    fetchFalso
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }, { id: "b" }] }))
      .mockResolvedValueOnce(json(mensaje("a", 100)))
      .mockResolvedValueOnce(json(mensaje("b", 200)));

    const mails = await conector.listarMailsDesde(new Date(50_500));

    const listado = pedido(0).url;
    expect(listado.pathname).toBe("/gmail/v1/users/me/messages");
    // 50.500 ms → 50 segundos (Gmail usa segundos).
    expect(listado.searchParams.get("q")).toBe("in:inbox after:50");
    expect(pedido(1).url.href).toBe(`${API}/messages/a?format=full`);
    // Más recientes primero.
    expect(mails.map((m) => m.id)).toEqual(["b", "a"]);
    expect(mails[0].asunto).toBe("Asunto b");
  });

  test("sigue las páginas hasta el final", async () => {
    fetchFalso
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json({ messages: [{ id: "b" }] }))
      .mockResolvedValueOnce(json(mensaje("a", 1)))
      .mockResolvedValueOnce(json(mensaje("b", 2)));

    const mails = await conector.listarMailsDesde(new Date(0));

    expect(pedido(1).url.searchParams.get("pageToken")).toBe("p2");
    expect(mails).toHaveLength(2);
  });

  test("respeta el límite: no pide más páginas ni más detalles", async () => {
    fetchFalso
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }, { id: "b" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json(mensaje("a", 1)))
      .mockResolvedValueOnce(json(mensaje("b", 2)));

    const mails = await conector.listarMailsDesde(new Date(0), { limite: 2 });

    expect(pedido(0).url.searchParams.get("maxResults")).toBe("2");
    expect(fetchFalso).toHaveBeenCalledTimes(3);
    expect(mails).toHaveLength(2);
  });

  test("sin mails nuevos devuelve una lista vacía", async () => {
    fetchFalso.mockResolvedValueOnce(json({ resultSizeEstimate: 0 }));
    expect(await conector.listarMailsDesde(new Date())).toEqual([]);
  });

  test("manda el token en cada pedido", async () => {
    fetchFalso
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }] }))
      .mockResolvedValueOnce(json(mensaje("a", 1)));

    await conector.listarMailsDesde(new Date(0));

    // Se pide al proveedor en cada llamada: así un token renovado se usa al toque.
    expect(obtenerToken).toHaveBeenCalledTimes(2);
    expect(new Headers(pedido(0).init.headers).get("Authorization")).toBe(
      "Bearer token-de-prueba",
    );
  });
});

describe("por conversación", () => {
  test("moverConversacionACarpeta llama a threads/{id}/modify", async () => {
    fetchFalso.mockResolvedValueOnce(json({ id: "h/1" }));

    await conector.moverConversacionACarpeta("h/1", "Label_9");

    const { url, init } = pedido(0);
    expect(url.href).toBe(`${API}/threads/h%2F1/modify`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      addLabelIds: ["Label_9"],
      removeLabelIds: ["INBOX"],
    });
  });

  test("marcarConversacionConCarpeta no quita INBOX", async () => {
    fetchFalso.mockResolvedValueOnce(json({ id: "h1" }));

    await conector.marcarConversacionConCarpeta("h1", "Label_9");

    const { url, init } = pedido(0);
    expect(url.href).toBe(`${API}/threads/h1/modify`);
    expect(JSON.parse(String(init.body))).toEqual({ addLabelIds: ["Label_9"] });
  });
});

describe("asegurarCarpeta", () => {
  test("asegurarCarpeta renombra con labels.patch", async () => {
    fetchFalso
      .mockResolvedValueOnce(
        json({ labels: [{ id: "Label_9", name: "Inboxa/Informativo" }] }),
      )
      .mockResolvedValueOnce(json({ id: "Label_9", name: "Inboxa/Informational" }));

    expect(
      await conector.asegurarCarpeta({ id: "Label_9", nombre: "Inboxa/Informational" }),
    ).toEqual({ id: "Label_9", nombre: "Inboxa/Informational" });

    expect(fetchFalso).toHaveBeenCalledTimes(2);
    const { url, init } = pedido(1);
    expect(url.href).toBe(`${API}/labels/Label_9`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Inboxa/Informational" });
  });

  test("asegurarCarpeta con el mismo nombre no escribe nada", async () => {
    fetchFalso.mockResolvedValueOnce(
      json({ labels: [{ id: "Label_9", name: "Inboxa/FYI" }] }),
    );

    expect(
      await conector.asegurarCarpeta({ id: "Label_9", nombre: "Inboxa/FYI" }),
    ).toEqual({ id: "Label_9", nombre: "Inboxa/FYI" });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(pedido(0).init.method ?? "GET").toBe("GET");
  });

  test("si otra etiqueta ya tiene el nombre nuevo, adopta esa en vez de renombrar", async () => {
    fetchFalso.mockResolvedValueOnce(
      json({
        labels: [
          { id: "Label_9", name: "Inboxa/Informativo" },
          { id: "Label_3", name: "inboxa/fyi" },
        ],
      }),
    );

    expect(
      await conector.asegurarCarpeta({ id: "Label_9", nombre: "Inboxa/FYI" }),
    ).toEqual({ id: "Label_3", nombre: "inboxa/fyi" });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  test("si crear choca con otra corrida (409), relee y devuelve la existente", async () => {
    fetchFalso
      .mockResolvedValueOnce(json({ labels: [] }))
      .mockResolvedValueOnce(
        json({ error: { status: "ALREADY_EXISTS", errors: [{ reason: "duplicate" }] } }, 409),
      )
      .mockResolvedValueOnce(json({ labels: [{ id: "Label_4", name: "Clientes" }] }));

    expect(await conector.asegurarCarpeta({ id: null, nombre: "Clientes" })).toEqual({
      id: "Label_4",
      nombre: "Clientes",
    });
  });

  describe("asegurarCarpeta con id inexistente busca por nombre o crea", () => {
    test("si ya existe por nombre (sin importar mayúsculas), la devuelve sin crear otra", async () => {
      fetchFalso.mockResolvedValueOnce(
        json({ labels: [{ id: "Label_1", name: "Facturas" }] }),
      );

      expect(
        await conector.asegurarCarpeta({ id: "Label_borrada", nombre: "facturas" }),
      ).toEqual({ id: "Label_1", nombre: "Facturas" });
      expect(fetchFalso).toHaveBeenCalledTimes(1);
    });

    test("si no existe, la crea visible", async () => {
      fetchFalso
        .mockResolvedValueOnce(json({ labels: [{ id: "INBOX", name: "INBOX" }] }))
        .mockResolvedValueOnce(json({ id: "Label_9", name: "Clientes" }));

      expect(await conector.asegurarCarpeta({ id: null, nombre: "Clientes" })).toEqual({
        id: "Label_9",
        nombre: "Clientes",
      });
      const { url, init } = pedido(1);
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
  const errorGoogle = (status: number, reason: string) =>
    json({ error: { code: status, errors: [{ reason }] } }, status);

  test("401 → hay que volver a conectar", async () => {
    fetchFalso.mockResolvedValueOnce(errorGoogle(401, "authError"));
    await expect(conector.asegurarCarpeta({ id: null, nombre: "X" })).rejects.toBeInstanceOf(
      ErrorDeConexionCorreo,
    );
  });

  test("403 por permiso faltante → hay que volver a conectar", async () => {
    fetchFalso.mockResolvedValueOnce(errorGoogle(403, "insufficientPermissions"));
    await expect(conector.asegurarCarpeta({ id: null, nombre: "X" })).rejects.toBeInstanceOf(
      ErrorDeConexionCorreo,
    );
  });

  test("403 por API deshabilitada → error común: es configuración nuestra, reconectar no sirve", async () => {
    fetchFalso.mockResolvedValueOnce(errorGoogle(403, "accessNotConfigured"));
    const error = await conector.asegurarCarpeta({ id: null, nombre: "X" }).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(ErrorDeConexionCorreo);
    expect(String(error)).toMatch(/accessNotConfigured/);
  });

  test("403 por límite de uso → error común (reintentar más tarde sirve)", async () => {
    fetchFalso.mockResolvedValueOnce(errorGoogle(403, "userRateLimitExceeded"));
    const error = await conector.asegurarCarpeta({ id: null, nombre: "X" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ErrorDeConexionCorreo);
    expect(String(error)).toMatch(/userRateLimitExceeded/);
  });

  test("500 → error común con el código", async () => {
    fetchFalso.mockResolvedValueOnce(new Response("caído", { status: 500 }));
    await expect(conector.asegurarCarpeta({ id: null, nombre: "X" })).rejects.toThrow(/500/);
  });
});

describe("enlace de cada mail", () => {
  test("abre la conversación en Gmail con la cuenta del usuario", async () => {
    fetchFalso
      .mockResolvedValueOnce(json({ messages: [{ id: "a" }] }))
      .mockResolvedValueOnce(json(mensaje("a", 1)));

    const [mail] = await conector.listarMailsDesde(new Date(0));

    expect(mail.enlace).toBe("https://mail.google.com/mail/?authuser=yo%40x.com#all/h-a");
  });

  test("sin email, lo pide al perfil una sola vez", async () => {
    const sinEmail = new GmailConnector({ obtenerToken, fetch: fetchFalso });
    fetchFalso.mockImplementation(async (url) => {
      const ruta = new URL(String(url)).pathname;
      if (ruta.endsWith("/profile")) return json({ emailAddress: "otra@x.com" });
      if (ruta.endsWith("/messages")) return json({ messages: [{ id: "a" }] });
      return json(mensaje("a", 1));
    });

    await sinEmail.listarMailsDesde(new Date(0));
    const [mail] = await sinEmail.listarMailsDesde(new Date(0));

    expect(mail.enlace).toContain("authuser=otra%40x.com");
    const perfiles = fetchFalso.mock.calls.filter(([url]) => String(url).endsWith("/profile"));
    expect(perfiles).toHaveLength(1);
  });
});

describe("insertarEnBandeja", () => {
  const resumen = {
    asunto: "Inboxa — 1 para hacer hoy",
    texto: "Requiere acción",
    html: "<p>Requiere acción</p>",
    carpetaId: "Label_9",
  };

  test("inserta (no envía) un mail sin leer en la bandeja, con la etiqueta", async () => {
    fetchFalso.mockResolvedValueOnce(json({ id: "insertado-1" }));

    const id = await conector.insertarEnBandeja(resumen);

    expect(id).toBe("insertado-1");
    const { url, init } = pedido(0);
    // messages.insert es POST a /messages (no hay /insert en la URL).
    expect(url.href).toBe(`${API}/messages`);
    expect(init.method).toBe("POST");
    const cuerpo = JSON.parse(String(init.body));
    expect(cuerpo.labelIds).toEqual(["INBOX", "UNREAD", "Label_9"]);
    // base64url: sin "+", "/" ni relleno "=".
    expect(cuerpo.raw).toMatch(/^[A-Za-z0-9_-]+$/);
    const mime = Buffer.from(cuerpo.raw, "base64url").toString("utf8");
    expect(mime).toContain("From: Inboxa <yo@x.com>");
    expect(mime).toContain("To: Inboxa <yo@x.com>");
    expect(fetchFalso.mock.calls.some(([u]) => String(u).includes("/send"))).toBe(false);
  });

  test("un 401 pide reconectar, como en los demás métodos", async () => {
    fetchFalso.mockResolvedValueOnce(json({ error: { status: "UNAUTHENTICATED" } }, 401));

    await expect(conector.insertarEnBandeja(resumen)).rejects.toBeInstanceOf(
      ErrorDeConexionCorreo,
    );
  });
});

describe("listarMailsDesde con archivados", () => {
  test("busca en todo el buzón salvo enviados, borradores, spam y papelera", async () => {
    fetchFalso.mockResolvedValueOnce(json({}));

    await conector.listarMailsDesde(new Date(50_500), { incluirArchivados: true });

    expect(pedido(0).url.searchParams.get("q")).toBe(
      "-in:sent -in:drafts -in:spam -in:trash after:50",
    );
  });
});
