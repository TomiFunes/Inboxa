import { describe, expect, it } from "vitest";
import type { SummaryContent } from "./store";
import { readStoredContent } from "./stored-content";

// v1: the JSON exactly as it was saved in `resumenes.contenido` before the English
// rename. Old rows keep this shape, so the reader must keep accepting it.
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
      folder: "action_required",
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
      folder: "to_reply",
      link: "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  sorted: { fyi: 2, notifications: 5 },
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
      folder: "admin",
      link: "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

// v2: what is saved since the rename, the SummaryContent as it is.
const STORED_V2 = {
  "actionRequired": [
    {
      "mailId": "m1",
      "sender": "Ana",
      "subject": "Aprobar presupuesto",
      "ask": "Aprobar el presupuesto",
      "deadline": "viernes",
      "folder": "action_required",
      "link": "https://mail.google.com/mail/u/0/#all/t1",
    },
  ],
  "toReply": [
    {
      "mailId": "m2",
      "sender": "Lucía",
      "subject": "¿Almorzamos?",
      "ask": "Confirmar",
      "deadline": null,
      "folder": "to_reply",
      "link": "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  "sorted": { "fyi": 2, "notifications": 5 },
  "uncertain": [
    {
      "mailId": "m3",
      "sender": "x@ejemplo.com",
      "subject": "Re: lo que hablamos",
      "ask": "",
      "deadline": null,
      "folder": null,
      "link": "https://mail.google.com/mail/u/0/#all/t3",
    },
    {
      "mailId": "m4",
      "sender": "Banco",
      "subject": "Resumen de cuenta",
      "ask": "",
      "deadline": null,
      "folder": "admin",
      "link": "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

describe("stored summary content", () => {
  it("reads a summary saved before the rename", () => {
    expect(readStoredContent(STORED)).toStrictEqual(CONTENT);
  });

  it("reads the new shape", () => {
    expect(readStoredContent(STORED_V2)).toStrictEqual(CONTENT);
  });

  it("rejects an unknown shape", () => {
    expect(() => readStoredContent({})).toThrow(/resumenes\.contenido/);
  });

  it("rejects an unknown folder key", () => {
    const line = { ...STORED["dudosos"][0], "carpeta": "inventada" };
    expect(() => readStoredContent({ ...STORED, "dudosos": [line] })).toThrow(/resumenes\.contenido/);
  });

  it("rejects an unknown folder key in the new shape", () => {
    const line = { ...STORED_V2["uncertain"][0], "folder": "requiere_accion" };
    expect(() => readStoredContent({ ...STORED_V2, "uncertain": [line] })).toThrow(/resumenes\.contenido/);
  });
});
