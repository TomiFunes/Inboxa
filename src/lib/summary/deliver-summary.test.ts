import { describe, expect, test } from "vitest";
import { InMemoryConnector } from "@/lib/mail/in-memory";
import type { RunMail } from "@/lib/processing/process-inbox";
import { InMemorySummaryStore } from "./store";
import { buildSummary } from "./build-summary";
import { buildSummaryContent, localDate } from "./content";
import { deliverSummary } from "./deliver-summary";

const USER = { id: "u1", timeZone: "America/Argentina/Buenos_Aires" };
// 02:30 UTC del 9 = 23:30 del 8 en Buenos Aires.
const NOW = new Date("2026-12-09T02:30:00Z");

const mail = (mailId: string): RunMail => ({
  mailId,
  sender: "Ana López <ana@x.com>",
  subject: `Asunto ${mailId}`,
  folder: "action_required",
  confidence: "high",
  ask: "Aprobar el presupuesto",
  deadline: null,
  link: `https://correo.test/${mailId}`,
});

function setup() {
  const connector = new InMemoryConnector();
  const store = new InMemorySummaryStore();
  return { connector, store, deps: { connector, store, now: () => NOW } };
}

describe("entregarResumen", () => {
  test("sin mails no hace nada", async () => {
    const { connector, store, deps } = setup();

    expect(await deliverSummary(USER, "en", [], deps)).toBeNull();
    expect(connector.inserted()).toEqual([]);
    expect(connector.folders()).toEqual([]);
    expect(await store.latest(USER.id, 1)).toEqual([]);
  });

  test("inserta el resumen con su etiqueta, lo guarda y vincula los mails", async () => {
    const { connector, store, deps } = setup();
    const mails = [mail("m1"), mail("m2")];

    const id = await deliverSummary(USER, "en", mails, deps);

    const [label] = connector.folders();
    expect(label.name).toBe("Inboxa/Summaries");
    const date = localDate(NOW, USER.timeZone);
    expect(date).toBe("2026-12-08");
    const built = buildSummary(buildSummaryContent(mails), "en", date);
    expect(connector.inserted()).toEqual([
      { id: expect.any(String), ...built, folderId: label.id },
    ]);
    const [saved] = await store.latest(USER.id, 1);
    expect(saved).toMatchObject({ id, date, content: buildSummaryContent(mails) });
    expect(store.summaryOf(USER.id, "m1")).toBe(id);
    expect(store.summaryOf(USER.id, "m2")).toBe(id);
    expect(await store.latestLabel(USER.id)).toBe(label.id);
  });

  test("si cambia el idioma, renombra la misma etiqueta en vez de crear otra", async () => {
    const { connector, deps } = setup();

    await deliverSummary(USER, "en", [mail("m1")], deps);
    await deliverSummary(USER, "es", [mail("m2")], deps);

    expect(connector.folders().map((c) => c.name)).toEqual(["Inboxa/Resúmenes"]);
    const [first, second] = connector.inserted();
    expect(second.folderId).toBe(first.folderId);
  });

  test("si falla la inserción, propaga el error y no guarda nada", async () => {
    const { connector, store, deps } = setup();
    connector.insertIntoInbox = async () => {
      throw new Error("Gmail respondió 500");
    };

    await expect(deliverSummary(USER, "en", [mail("m1")], deps)).rejects.toThrow("500");
    expect(await store.latest(USER.id, 1)).toEqual([]);
  });
});
