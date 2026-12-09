import { describe, expect, it } from "vitest";
import type { ContenidoResumen } from "./almacen";
import { contenidoParaGuardar, leerContenidoGuardado } from "./contenido-guardado";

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

const CONTENT: ContenidoResumen = {
  requiereAccion: [
    {
      mailId: "m1",
      remitente: "Ana",
      asunto: "Aprobar presupuesto",
      quePide: "Aprobar el presupuesto",
      plazo: "viernes",
      carpeta: "requiere_accion",
      enlace: "https://mail.google.com/mail/u/0/#all/t1",
    },
  ],
  porResponder: [
    {
      mailId: "m2",
      remitente: "Lucía",
      asunto: "¿Almorzamos?",
      quePide: "Confirmar",
      plazo: null,
      carpeta: "por_responder",
      enlace: "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  ordenados: { informativo: 2, notificaciones: 5 },
  dudosos: [
    {
      mailId: "m3",
      remitente: "x@ejemplo.com",
      asunto: "Re: lo que hablamos",
      quePide: "",
      plazo: null,
      carpeta: null,
      enlace: "https://mail.google.com/mail/u/0/#all/t3",
    },
    {
      mailId: "m4",
      remitente: "Banco",
      asunto: "Resumen de cuenta",
      quePide: "",
      plazo: null,
      carpeta: "administracion",
      enlace: "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

describe("stored summary content", () => {
  it("reads the stored JSON exactly as it is saved today", () => {
    expect(leerContenidoGuardado(STORED)).toStrictEqual(CONTENT);
  });

  it("writes the same JSON shape it reads", () => {
    expect(contenidoParaGuardar(CONTENT)).toStrictEqual(STORED);
  });

  it("rejects an unknown shape", () => {
    expect(() => leerContenidoGuardado({})).toThrow(/resumenes\.contenido/);
  });

  it("rejects an unknown folder key", () => {
    const line = { ...STORED["dudosos"][0], "carpeta": "inventada" };
    expect(() => leerContenidoGuardado({ ...STORED, "dudosos": [line] })).toThrow(/resumenes\.contenido/);
  });
});
