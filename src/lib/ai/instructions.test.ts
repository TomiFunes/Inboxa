import { describe, expect, test } from "vitest";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import { instructions } from "./instructions";
import { toWireFolderKey } from "./wire";

// The prompt is written with the wire keys, the way ClaudeClassifier passes them.
const folders = DEFAULT_FOLDERS.map(({ key, description }) => ({ key: toWireFolderKey(key), description }));

describe("classifier instructions", () => {
  const text = instructions(folders, "es");

  test("lists every folder, personal included", () => {
    for (const { key } of folders) expect(text).toContain(`\`${key}\``);
  });

  test("verifying the email or confirming the account goes to requiere_accion with confidence alta", () => {
    expect(text).toMatch(/verific\w+ (tu|el) correo/i);
    expect(text).toContain(
      '"Verify your email address" (de un servicio en el que la persona se acaba de registrar) → `requiere_accion`, alta',
    );
  });

  test("explains the difference between notificaciones and newsletters", () => {
    expect(text).toContain("`notificaciones` avisa algo sobre la cuenta, un pedido o una herramienta de la persona");
    expect(text).toContain("`newsletters` es el mismo mensaje para muchos");
  });

  test("an urgent request from someone close wins requiere_accion over personal", () => {
    expect(text).toContain(
      "Si un mail personal pide algo para hoy o con un plazo cercano, va a `requiere_accion`",
    );
  });

  test("says requiere_accion and personal stay in the inbox, without contradicting itself", () => {
    expect(text).not.toContain("única carpeta que queda");
    expect(text).toContain("Dos carpetas quedan en la bandeja de entrada: `requiere_accion` y `personal`");
    expect(text).toContain("solo sale de la bandeja si su carpeta no es una de esas dos");
  });

  test("a personal email waiting for a reply without urgency goes to personal, not por_responder", () => {
    expect(text).toContain("aunque espere una respuesta, va a `personal` y no a `por_responder`");
    expect(text).toContain('"¿Venís el sábado al asado?" (de un amigo) → `personal`, alta');
  });

  test("an automatic notice about the person's own things is notificaciones, not personal", () => {
    expect(text).toContain("\`personal\` lo escribe una persona, no un sistema");
    expect(text).toContain(
      "Un aviso automático es \`notificaciones\` aunque trate de algo de la persona (su pedido, su cuenta, su turno)",
    );
    expect(text).toContain("respuestas a sus postulaciones de empleo");
    expect(text).toContain(
      '"Tu turno del martes 16/12 a las 10 h quedó confirmado." (de un sistema de turnos) → \`notificaciones\`, alta',
    );
  });

  test("the personal description does not invite automatic notices in", () => {
    const personal = folders.find((c) => c.key === "personal")!;
    expect(personal.description).toContain("escrito por una persona, no por un sistema");
    expect(personal.description).not.toMatch(/turnos|DNI/);
  });

  test("is identical between calls (otherwise the cache breaks)", () => {
    expect(instructions(folders, "es")).toBe(text);
  });
});
