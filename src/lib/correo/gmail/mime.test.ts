import { describe, expect, test } from "vitest";
import { armarMime, codificarAsunto } from "./mime";

const decodificar = (base64: string) =>
  Buffer.from(base64.replace(/\r\n/g, ""), "base64").toString("utf8");

describe("codificarAsunto", () => {
  test("deja igual un asunto ASCII", () => {
    expect(codificarAsunto("Hola")).toBe("Hola");
  });

  test("codifica en RFC 2047 un asunto con acentos o símbolos", () => {
    const asunto = "Inboxa — 3 para hacer hoy · 8 dic";
    const codificado = codificarAsunto(asunto);

    expect(codificado).toMatch(/^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/);
    expect(decodificar(codificado.slice("=?UTF-8?B?".length, -2))).toBe(asunto);
  });
});

describe("armarMime", () => {
  const mime = armarMime({
    de: "yo@x.com",
    para: "yo@x.com",
    asunto: "Resúmenes",
    texto: "Resúmenes 📎 en texto",
    html: "<p>Resúmenes 📎 en HTML</p>",
    fecha: new Date("2026-12-08T12:00:00Z"),
  });

  test("tiene los encabezados de un mail de Inboxa al propio usuario", () => {
    expect(mime).toContain("From: Inboxa <yo@x.com>\r\n");
    expect(mime).toContain("To: Inboxa <yo@x.com>\r\n");
    expect(mime).toContain("MIME-Version: 1.0\r\n");
    expect(mime).toContain(`Subject: ${codificarAsunto("Resúmenes")}\r\n`);
    expect(mime).toMatch(/Content-Type: multipart\/alternative; boundary="[^"]+"\r\n/);
  });

  test("trae la parte de texto y la HTML en UTF-8 y base64, sin perder caracteres", () => {
    const boundary = /boundary="([^"]+)"/.exec(mime)![1];
    const partes = mime.split(`--${boundary}`).slice(1, 3);

    expect(partes[0]).toContain("Content-Type: text/plain; charset=UTF-8");
    expect(partes[1]).toContain("Content-Type: text/html; charset=UTF-8");
    for (const parte of partes) {
      expect(parte).toContain("Content-Transfer-Encoding: base64");
    }
    const cuerpo = (parte: string) => parte.split("\r\n\r\n")[1].trim();
    expect(decodificar(cuerpo(partes[0]))).toBe("Resúmenes 📎 en texto");
    expect(decodificar(cuerpo(partes[1]))).toBe("<p>Resúmenes 📎 en HTML</p>");
  });

  test("corta el base64 en líneas de 76 caracteres como máximo", () => {
    const largo = armarMime({
      de: "yo@x.com",
      para: "yo@x.com",
      asunto: "x",
      texto: "á".repeat(500),
      html: "é".repeat(500),
      fecha: new Date(0),
    });
    const lineas = largo.split("\r\n");
    expect(Math.max(...lineas.map((l) => l.length))).toBeLessThanOrEqual(76);
  });

  test("cierra el multipart", () => {
    const boundary = /boundary="([^"]+)"/.exec(mime)![1];
    expect(mime.trimEnd().endsWith(`--${boundary}--`)).toBe(true);
  });
});
