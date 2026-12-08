import { describe, expect, test } from "vitest";
import type { Mail } from "@/lib/correo/tipos";
import { LARGO_MAXIMO_CUERPO, prepararMail } from "./preparar-mail";

const mail = (cuerpoTexto: string): Mail => ({
  id: "m1",
  hiloId: "h1",
  de: "Ana <ana@empresa.com>",
  asunto: "Reunión",
  fecha: new Date("2026-12-07T08:00:00Z"),
  extracto: "extracto",
  cuerpoTexto,
  carpetas: ["INBOX"],
  enlace: "https://correo.test/h-1",
});

const cuerpo = (texto: string) => prepararMail(mail(texto)).cuerpo;

describe("prepararMail", () => {
  test("quita las líneas citadas con >", () => {
    expect(cuerpo("Dale, va.\n> Hola\n> ¿Venís?")).toBe("Dale, va.");
  });

  test.each([
    "El lun, 1 dic 2026 a las 10:00, Ana <a@x.com> escribió:",
    "On Mon, Dec 1, 2026 at 10:00 AM Ana <a@x.com> wrote:",
    "-----Original Message-----",
    "De: Ana <a@x.com>\nEnviado: lunes, 1 de diciembre de 2026 10:00",
  ])("corta en 'El … escribió:' y similares: %s", (marcador) => {
    expect(cuerpo(`Respuesta nueva\n\n${marcador}\nTexto viejo\nMás viejo`)).toBe(
      "Respuesta nueva",
    );
  });

  test("un 'De:' sin 'Enviado:' abajo no corta", () => {
    expect(cuerpo("De: parte de Ana, gracias.\nSaludos")).toBe(
      "De: parte de Ana, gracias.\nSaludos",
    );
  });

  test("quita la firma después de '-- '", () => {
    expect(cuerpo("Hola\n-- \nAna\nGerente")).toBe("Hola");
  });

  test("recorta a 4000 caracteres y lo marca", () => {
    expect(LARGO_MAXIMO_CUERPO).toBe(4000);
    expect(cuerpo("a".repeat(5000))).toBe(`${"a".repeat(4000)}\n[…recortado]`);
  });

  test("un cuerpo de exactamente 4000 caracteres no se marca", () => {
    expect(cuerpo("a".repeat(4000))).toBe("a".repeat(4000));
  });

  test("un mail sin texto útil queda como '(sin texto)'", () => {
    expect(cuerpo("")).toBe("(sin texto)");
    expect(cuerpo("> solo cita")).toBe("(sin texto)");
    expect(cuerpo("-- \nAna")).toBe("(sin texto)");
  });

  test("conserva de, asunto y fecha", () => {
    const preparado = prepararMail(mail("Hola"));
    expect(preparado.de).toBe("Ana <ana@empresa.com>");
    expect(preparado.asunto).toBe("Reunión");
    expect(preparado.fecha).toEqual(new Date("2026-12-07T08:00:00Z"));
  });

  test("no incluye extracto ni carpetas", () => {
    expect(Object.keys(prepararMail(mail("Hola")))).toEqual([
      "de",
      "asunto",
      "fecha",
      "cuerpo",
    ]);
  });
});
