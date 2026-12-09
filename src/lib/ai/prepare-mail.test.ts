import { describe, expect, test } from "vitest";
import type { Mail } from "@/lib/mail/types";
import { MAX_BODY_LENGTH, prepareMail } from "./prepare-mail";

const mail = (bodyText: string): Mail => ({
  id: "m1",
  threadId: "h1",
  from: "Ana <ana@empresa.com>",
  subject: "Reunión",
  date: new Date("2026-12-07T08:00:00Z"),
  snippet: "extracto",
  bodyText,
  folders: ["INBOX"],
  link: "https://correo.test/h-1",
});

const body = (text: string) => prepareMail(mail(text)).body;

describe("prepararMail", () => {
  test("quita las líneas citadas con >", () => {
    expect(body("Dale, va.\n> Hola\n> ¿Venís?")).toBe("Dale, va.");
  });

  test.each([
    "El lun, 1 dic 2026 a las 10:00, Ana <a@x.com> escribió:",
    "On Mon, Dec 1, 2026 at 10:00 AM Ana <a@x.com> wrote:",
    "-----Original Message-----",
    "De: Ana <a@x.com>\nEnviado: lunes, 1 de diciembre de 2026 10:00",
  ])("corta en 'El … escribió:' y similares: %s", (marker) => {
    expect(body(`Respuesta nueva\n\n${marker}\nTexto viejo\nMás viejo`)).toBe(
      "Respuesta nueva",
    );
  });

  test("un 'De:' sin 'Enviado:' abajo no corta", () => {
    expect(body("De: parte de Ana, gracias.\nSaludos")).toBe(
      "De: parte de Ana, gracias.\nSaludos",
    );
  });

  test("quita la firma después de '-- '", () => {
    expect(body("Hola\n-- \nAna\nGerente")).toBe("Hola");
  });

  test("recorta a 4000 caracteres y lo marca", () => {
    expect(MAX_BODY_LENGTH).toBe(4000);
    expect(body("a".repeat(5000))).toBe(`${"a".repeat(4000)}\n[…recortado]`);
  });

  test("un cuerpo de exactamente 4000 caracteres no se marca", () => {
    expect(body("a".repeat(4000))).toBe("a".repeat(4000));
  });

  test("un mail sin texto útil queda como '(sin texto)'", () => {
    expect(body("")).toBe("(sin texto)");
    expect(body("> solo cita")).toBe("(sin texto)");
    expect(body("-- \nAna")).toBe("(sin texto)");
  });

  test("conserva de, asunto y fecha", () => {
    const prepared = prepareMail(mail("Hola"));
    expect(prepared.from).toBe("Ana <ana@empresa.com>");
    expect(prepared.subject).toBe("Reunión");
    expect(prepared.date).toEqual(new Date("2026-12-07T08:00:00Z"));
  });

  test("no incluye extracto ni carpetas", () => {
    expect(Object.keys(prepareMail(mail("Hola")))).toEqual([
      "from",
      "subject",
      "date",
      "body",
    ]);
  });
});
