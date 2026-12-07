import { describe, expect, test } from "vitest";
import {
  aMail,
  cuerpoEnTexto,
  decodificarCuerpo,
  encabezado,
  htmlATexto,
  type MensajeGmail,
} from "./mensaje";

const b64 = (texto: string, charset: BufferEncoding = "utf8") =>
  Buffer.from(texto, charset).toString("base64url");

describe("decodificarCuerpo", () => {
  test("decodifica base64url con tildes y ñ", () => {
    expect(decodificarCuerpo(b64("Reunión mañana ¿sí?"))).toBe("Reunión mañana ¿sí?");
  });

  test("respeta el charset del mail (latin1)", () => {
    expect(decodificarCuerpo(b64("Año", "latin1"), "iso-8859-1")).toBe("Año");
  });

  test("con un charset desconocido cae a utf-8 en vez de fallar", () => {
    expect(decodificarCuerpo(b64("hola"), "charset-inventado")).toBe("hola");
  });
});

describe("htmlATexto", () => {
  test("saca etiquetas, estilos y convierte saltos", () => {
    const html =
      "<html><head><style>p{color:red}</style></head><body><p>Hola&nbsp;Ana</p><p>Factura &amp; recibo<br>adjuntos</p></body></html>";
    expect(htmlATexto(html)).toBe("Hola Ana\nFactura & recibo\nadjuntos");
  });

  test("decodifica las entidades del snippet de Gmail", () => {
    expect(htmlATexto("No te olvides de l&#39;agenda")).toBe("No te olvides de l'agenda");
  });
});

describe("encabezado", () => {
  test("no distingue mayúsculas y devuelve vacío si falta", () => {
    const parte = { headers: [{ name: "subject", value: "Hola" }] };
    expect(encabezado(parte, "Subject")).toBe("Hola");
    expect(encabezado(parte, "From")).toBe("");
  });
});

describe("cuerpoEnTexto", () => {
  test("en un multipart prefiere text/plain", () => {
    const payload = {
      mimeType: "multipart/alternative",
      parts: [
        { mimeType: "text/html", body: { data: b64("<b>HTML</b>") } },
        { mimeType: "text/plain", body: { data: b64("Texto plano") } },
      ],
    };
    expect(cuerpoEnTexto(payload)).toBe("Texto plano");
  });

  test("si solo hay HTML, lo convierte", () => {
    const payload = { mimeType: "text/html", body: { data: b64("<p>Solo HTML</p>") } };
    expect(cuerpoEnTexto(payload)).toBe("Solo HTML");
  });

  test("busca en partes anidadas e ignora adjuntos", () => {
    const payload = {
      mimeType: "multipart/mixed",
      parts: [
        { mimeType: "text/plain", filename: "notas.txt", body: { data: b64("adjunto") } },
        {
          mimeType: "multipart/alternative",
          parts: [{ mimeType: "text/plain", body: { data: b64("El cuerpo") } }],
        },
      ],
    };
    expect(cuerpoEnTexto(payload)).toBe("El cuerpo");
  });

  test("sin cuerpo devuelve vacío", () => {
    expect(cuerpoEnTexto(undefined)).toBe("");
    expect(cuerpoEnTexto({ mimeType: "multipart/mixed", parts: [] })).toBe("");
  });
});

describe("aMail", () => {
  const mensaje: MensajeGmail = {
    id: "m1",
    threadId: "h1",
    labelIds: ["INBOX", "UNREAD"],
    snippet: "Te paso la factura",
    internalDate: "1796601600000",
    payload: {
      mimeType: "text/plain",
      headers: [
        { name: "From", value: "Ana <ana@empresa.com>" },
        { name: "Subject", value: "Factura de noviembre" },
      ],
      body: { data: b64("Hola, adjunto la factura.") },
    },
  };

  test("normaliza los campos del mensaje", () => {
    expect(aMail(mensaje)).toEqual({
      id: "m1",
      hiloId: "h1",
      de: "Ana <ana@empresa.com>",
      asunto: "Factura de noviembre",
      fecha: new Date(1796601600000),
      extracto: "Te paso la factura",
      cuerpoTexto: "Hola, adjunto la factura.",
      carpetas: ["INBOX", "UNREAD"],
    });
  });

  test("un mail sin asunto lo indica", () => {
    const sinAsunto = { ...mensaje, payload: { ...mensaje.payload, headers: [] } };
    expect(aMail(sinAsunto).asunto).toBe("(sin asunto)");
  });
});
