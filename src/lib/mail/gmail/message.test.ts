import { describe, expect, test } from "vitest";
import {
  toMail,
  bodyAsText,
  decodeBody,
  header,
  htmlToText,
  type GmailMessage,
} from "./message";

const b64 = (text: string, charset: BufferEncoding = "utf8") =>
  Buffer.from(text, charset).toString("base64url");

describe("decodificarCuerpo", () => {
  test("decodifica base64url con tildes y ñ", () => {
    expect(decodeBody(b64("Reunión mañana ¿sí?"))).toBe("Reunión mañana ¿sí?");
  });

  test("respeta el charset del mail (latin1)", () => {
    expect(decodeBody(b64("Año", "latin1"), "iso-8859-1")).toBe("Año");
  });

  test("con un charset desconocido cae a utf-8 en vez de fallar", () => {
    expect(decodeBody(b64("hola"), "charset-inventado")).toBe("hola");
  });
});

describe("htmlATexto", () => {
  test("saca etiquetas, estilos y convierte saltos", () => {
    const html =
      "<html><head><style>p{color:red}</style></head><body><p>Hola&nbsp;Ana</p><p>Factura &amp; recibo<br>adjuntos</p></body></html>";
    expect(htmlToText(html)).toBe("Hola Ana\nFactura & recibo\nadjuntos");
  });

  test("decodifica las entidades del snippet de Gmail", () => {
    expect(htmlToText("No te olvides de l&#39;agenda")).toBe("No te olvides de l'agenda");
  });
});

describe("encabezado", () => {
  test("no distingue mayúsculas y devuelve vacío si falta", () => {
    const part = { headers: [{ name: "subject", value: "Hola" }] };
    expect(header(part, "Subject")).toBe("Hola");
    expect(header(part, "From")).toBe("");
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
    expect(bodyAsText(payload)).toBe("Texto plano");
  });

  test("si solo hay HTML, lo convierte", () => {
    const payload = { mimeType: "text/html", body: { data: b64("<p>Solo HTML</p>") } };
    expect(bodyAsText(payload)).toBe("Solo HTML");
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
    expect(bodyAsText(payload)).toBe("El cuerpo");
  });

  test("sin cuerpo devuelve vacío", () => {
    expect(bodyAsText(undefined)).toBe("");
    expect(bodyAsText({ mimeType: "multipart/mixed", parts: [] })).toBe("");
  });
});

describe("aMail", () => {
  const message: GmailMessage = {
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
    expect(toMail(message)).toEqual({
      id: "m1",
      threadId: "h1",
      from: "Ana <ana@empresa.com>",
      subject: "Factura de noviembre",
      date: new Date(1796601600000),
      snippet: "Te paso la factura",
      bodyText: "Hola, adjunto la factura.",
      folders: ["INBOX", "UNREAD"],
    });
  });

  test("un mail sin asunto lo indica", () => {
    const noSubject = { ...message, payload: { ...message.payload, headers: [] } };
    expect(toMail(noSubject).subject).toBe("(sin asunto)");
  });
});
