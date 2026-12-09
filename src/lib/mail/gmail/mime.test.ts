import { describe, expect, test } from "vitest";
import { buildMime, encodeSubject } from "./mime";

const decode = (base64: string) =>
  Buffer.from(base64.replace(/\r\n/g, ""), "base64").toString("utf8");

describe("codificarAsunto", () => {
  test("deja igual un asunto ASCII", () => {
    expect(encodeSubject("Hola")).toBe("Hola");
  });

  test("codifica en RFC 2047 un asunto con acentos o símbolos", () => {
    const subject = "Inboxa — 3 para hacer hoy · 8 dic";
    const encoded = encodeSubject(subject);

    expect(encoded).toMatch(/^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/);
    expect(decode(encoded.slice("=?UTF-8?B?".length, -2))).toBe(subject);
  });
});

describe("armarMime", () => {
  const mime = buildMime({
    from: "yo@x.com",
    to: "yo@x.com",
    subject: "Resúmenes",
    text: "Resúmenes 📎 en texto",
    html: "<p>Resúmenes 📎 en HTML</p>",
    date: new Date("2026-12-08T12:00:00Z"),
  });

  test("tiene los encabezados de un mail de Inboxa al propio usuario", () => {
    expect(mime).toContain("From: Inboxa <yo@x.com>\r\n");
    expect(mime).toContain("To: Inboxa <yo@x.com>\r\n");
    expect(mime).toContain("MIME-Version: 1.0\r\n");
    expect(mime).toContain(`Subject: ${encodeSubject("Resúmenes")}\r\n`);
    expect(mime).toMatch(/Content-Type: multipart\/alternative; boundary="[^"]+"\r\n/);
  });

  test("trae la parte de texto y la HTML en UTF-8 y base64, sin perder caracteres", () => {
    const boundary = /boundary="([^"]+)"/.exec(mime)![1];
    const parts = mime.split(`--${boundary}`).slice(1, 3);

    expect(parts[0]).toContain("Content-Type: text/plain; charset=UTF-8");
    expect(parts[1]).toContain("Content-Type: text/html; charset=UTF-8");
    for (const part of parts) {
      expect(part).toContain("Content-Transfer-Encoding: base64");
    }
    const body = (part: string) => part.split("\r\n\r\n")[1].trim();
    expect(decode(body(parts[0]))).toBe("Resúmenes 📎 en texto");
    expect(decode(body(parts[1]))).toBe("<p>Resúmenes 📎 en HTML</p>");
  });

  test("corta el base64 en líneas de 76 caracteres como máximo", () => {
    const longMime = buildMime({
      from: "yo@x.com",
      to: "yo@x.com",
      subject: "x",
      text: "á".repeat(500),
      html: "é".repeat(500),
      date: new Date(0),
    });
    const lines = longMime.split("\r\n");
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(76);
  });

  test("cierra el multipart", () => {
    const boundary = /boundary="([^"]+)"/.exec(mime)![1];
    expect(mime.trimEnd().endsWith(`--${boundary}--`)).toBe(true);
  });
});
