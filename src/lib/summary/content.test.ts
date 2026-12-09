import { describe, expect, test } from "vitest";
import type { Confidence } from "@/lib/ai/classifier";
import type { FolderKey } from "@/lib/processing/folders";
import type { RunMail } from "@/lib/processing/process-inbox";
import { buildSummaryContent, localDate, senderName } from "./content";

const mail = (
  mailId: string,
  folder: FolderKey | null,
  confidence: Confidence,
  sender = "Ana López <ana@x.com>",
): RunMail => ({
  mailId,
  sender,
  subject: `Asunto ${mailId}`,
  folder,
  confidence,
  ask: `Pide ${mailId}`,
  deadline: null,
  link: `https://correo.test/${mailId}`,
});

describe("contenidoDeResumen", () => {
  test("requiere acción va a su sección con cualquier confianza", () => {
    const c = buildSummaryContent([mail("a", "action_required", "low")]);
    expect(c.actionRequired.map((l) => l.mailId)).toEqual(["a"]);
    expect(c.uncertain).toEqual([]);
  });

  test("por responder va a su sección con cualquier confianza", () => {
    const c = buildSummaryContent([mail("a", "to_reply", "medium")]);
    expect(c.toReply.map((l) => l.mailId)).toEqual(["a"]);
  });

  test("lo ordenado con confianza alta se cuenta por carpeta", () => {
    const c = buildSummaryContent([
      mail("a", "notifications", "high"),
      mail("b", "notifications", "high"),
      mail("c", "newsletters", "high"),
    ]);
    expect(c.sorted).toEqual({ notifications: 2, newsletters: 1 });
    expect(c.uncertain).toEqual([]);
  });

  test("sin confianza alta o sin carpeta va a dudosos", () => {
    const c = buildSummaryContent([mail("a", "fyi", "medium"), mail("b", null, "low")]);
    expect(c.uncertain.map((l) => l.mailId)).toEqual(["a", "b"]);
    expect(c.sorted).toEqual({});
  });

  test("cada línea lleva el nombre del remitente y los datos del mail", () => {
    const [line] = buildSummaryContent([mail("a", "action_required", "high")]).actionRequired;
    expect(line).toEqual({
      mailId: "a",
      sender: "Ana López",
      subject: "Asunto a",
      ask: "Pide a",
      deadline: null,
      folder: "action_required",
      link: "https://correo.test/a",
    });
  });
});

describe("nombreDelRemitente", () => {
  test.each([
    ["Ana López <ana@x.com>", "Ana López"],
    ['"Banco" <no@b.com>', "Banco"],
    ["ana@x.com", "ana@x.com"],
    ["<ana@x.com>", "ana@x.com"],
  ])("%s → %s", (from, name) => {
    expect(senderName(from)).toBe(name);
  });
});

describe("fechaLocal", () => {
  test("usa el día local del usuario, no el de UTC", () => {
    // 02:30 UTC del 9 = 23:30 del 8 en Buenos Aires.
    expect(localDate(new Date("2026-12-09T02:30:00Z"), "America/Argentina/Buenos_Aires")).toBe(
      "2026-12-08",
    );
  });
});
