// Fixed data for the golden snapshots. Sample emails stay in Spanish on purpose:
// they play the part of a real user's inbox.
import type { Mail } from "@/lib/correo/tipos";
import type { ContenidoResumen, ResumenGuardado } from "@/lib/resumen/almacen";

export function sampleMail(overrides: Partial<Mail> = {}): Mail {
  return {
    id: "m1",
    hiloId: "t1",
    de: "Ana Pérez <ana@ejemplo.com>",
    asunto: "Aprobar presupuesto Q1",
    fecha: new Date("2026-12-08T11:05:00Z"),
    extracto: "¿Podés aprobar el presupuesto?",
    cuerpoTexto: "Hola Tomás,\n\n¿Podés aprobar el presupuesto antes del viernes?\n\nGracias",
    carpetas: ["INBOX"],
    enlace: "https://mail.google.com/mail/u/0/#all/t1",
    ...overrides,
  };
}

/** A summary with every section filled, including text that must be escaped. */
export const FULL_SUMMARY: ContenidoResumen = {
  requiereAccion: [
    {
      mailId: "m1",
      remitente: "Ana Pérez",
      asunto: "Aprobar presupuesto Q1",
      quePide: "Aprobar el presupuesto",
      plazo: "viernes",
      carpeta: "requiere_accion",
      enlace: "https://mail.google.com/mail/u/0/#all/t1",
    },
    {
      mailId: "m2",
      remitente: "Juan <b>&\"'",
      asunto: "Firmar <contrato> & anexo \"final\"",
      quePide: "Firmar el contrato",
      plazo: null,
      carpeta: "requiere_accion",
      enlace: "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  porResponder: [
    {
      mailId: "m3",
      remitente: "Lucía",
      asunto: "¿Almorzamos el jueves?",
      quePide: "Confirmar el almuerzo",
      plazo: null,
      carpeta: "por_responder",
      enlace: "https://mail.google.com/mail/u/0/#all/t3",
    },
  ],
  ordenados: { informativo: 2, notificaciones: 5, newsletters: 1 },
  dudosos: [
    {
      mailId: "m4",
      remitente: "desconocido@ejemplo.com",
      asunto: "Re: lo que hablamos",
      quePide: "",
      plazo: null,
      carpeta: null,
      enlace: "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

/** A summary with nothing to act on. */
export const QUIET_SUMMARY: ContenidoResumen = {
  requiereAccion: [],
  porResponder: [],
  ordenados: { newsletters: 3 },
  dudosos: [],
};

export const STORED_SUMMARIES: ResumenGuardado[] = [
  { id: "r2", fecha: "2026-12-08", contenido: FULL_SUMMARY, creadoEn: new Date("2026-12-08T11:00:00Z") },
  { id: "r1", fecha: "2026-12-07", contenido: QUIET_SUMMARY, creadoEn: new Date("2026-12-07T11:00:00Z") },
];
