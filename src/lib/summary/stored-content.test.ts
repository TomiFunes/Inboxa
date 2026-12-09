import { describe, expect, it } from "vitest";
import type { SummaryContent } from "./store";
import { toStoredContent, readStoredContent } from "./stored-content";

// The JSON exactly as `guardar` has been saving it in `resumenes.contenido`.
// Its keys are written as strings on purpose: renaming the code must not rename them.
const STORED = {
  "requiereAccion": [
    {
      "mailId": "m1",
      "remitente": "Ana",
      "asunto": "Aprobar presupuesto",
      "quePide": "Aprobar el presupuesto",
      "plazo": "viernes",
      "carpeta": "requiere_accion",
      "enlace": "https://mail.google.com/mail/u/0/#all/t1",
    },
  ],
  "porResponder": [
    {
      "mailId": "m2",
      "remitente": "Lucía",
      "asunto": "¿Almorzamos?",
      "quePide": "Confirmar",
      "plazo": null,
      "carpeta": "por_responder",
      "enlace": "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  "ordenados": { "informativo": 2, "notificaciones": 5 },
  "dudosos": [
    {
      "mailId": "m3",
      "remitente": "x@ejemplo.com",
      "asunto": "Re: lo que hablamos",
      "quePide": "",
      "plazo": null,
      "carpeta": null,
      "enlace": "https://mail.google.com/mail/u/0/#all/t3",
    },
    {
      "mailId": "m4",
      "remitente": "Banco",
      "asunto": "Resumen de cuenta",
      "quePide": "",
      "plazo": null,
      "carpeta": "administracion",
      "enlace": "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

const CONTENT: SummaryContent = {
  actionRequired: [
    {
      mailId: "m1",
      sender: "Ana",
      subject: "Aprobar presupuesto",
      ask: "Aprobar el presupuesto",
      deadline: "viernes",
      folder: "requiere_accion",
      link: "https://mail.google.com/mail/u/0/#all/t1",
    },
  ],
  toReply: [
    {
      mailId: "m2",
      sender: "Lucía",
      subject: "¿Almorzamos?",
      ask: "Confirmar",
      deadline: null,
      folder: "por_responder",
      link: "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  sorted: { informativo: 2, notificaciones: 5 },
  uncertain: [
    {
      mailId: "m3",
      sender: "x@ejemplo.com",
      subject: "Re: lo que hablamos",
      ask: "",
      deadline: null,
      folder: null,
      link: "https://mail.google.com/mail/u/0/#all/t3",
    },
    {
      mailId: "m4",
      sender: "Banco",
      subject: "Resumen de cuenta",
      ask: "",
      deadline: null,
      folder: "administracion",
      link: "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

describe("stored summary content", () => {
  it("reads the stored JSON exactly as it is saved today", () => {
    expect(readStoredContent(STORED)).toStrictEqual(CONTENT);
  });

  it("writes the same JSON shape it reads", () => {
    expect(toStoredContent(CONTENT)).toStrictEqual(STORED);
  });

  it("rejects an unknown shape", () => {
    expect(() => readStoredContent({})).toThrow(/resumenes\.contenido/);
  });

  it("rejects an unknown folder key", () => {
    const line = { ...STORED["dudosos"][0], "carpeta": "inventada" };
    expect(() => readStoredContent({ ...STORED, "dudosos": [line] })).toThrow(/resumenes\.contenido/);
  });
});
