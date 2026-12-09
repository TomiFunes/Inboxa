// Fixed data for the golden snapshots. Sample emails stay in Spanish on purpose:
// they play the part of a real user's inbox.
import type { Mail } from "@/lib/mail/types";
import type { SummaryContent, StoredSummary } from "@/lib/summary/store";

export function sampleMail(overrides: Partial<Mail> = {}): Mail {
  return {
    id: "m1",
    threadId: "t1",
    from: "Ana Pérez <ana@ejemplo.com>",
    subject: "Aprobar presupuesto Q1",
    date: new Date("2026-12-08T11:05:00Z"),
    snippet: "¿Podés aprobar el presupuesto?",
    bodyText: "Hola Tomás,\n\n¿Podés aprobar el presupuesto antes del viernes?\n\nGracias",
    folders: ["INBOX"],
    link: "https://mail.google.com/mail/u/0/#all/t1",
    ...overrides,
  };
}

/** A summary with every section filled, including text that must be escaped. */
export const FULL_SUMMARY: SummaryContent = {
  actionRequired: [
    {
      mailId: "m1",
      sender: "Ana Pérez",
      subject: "Aprobar presupuesto Q1",
      ask: "Aprobar el presupuesto",
      deadline: "viernes",
      folder: "requiere_accion",
      link: "https://mail.google.com/mail/u/0/#all/t1",
    },
    {
      mailId: "m2",
      sender: "Juan <b>&\"'",
      subject: "Firmar <contrato> & anexo \"final\"",
      ask: "Firmar el contrato",
      deadline: null,
      folder: "requiere_accion",
      link: "https://mail.google.com/mail/u/0/#all/t2",
    },
  ],
  toReply: [
    {
      mailId: "m3",
      sender: "Lucía",
      subject: "¿Almorzamos el jueves?",
      ask: "Confirmar el almuerzo",
      deadline: null,
      folder: "por_responder",
      link: "https://mail.google.com/mail/u/0/#all/t3",
    },
  ],
  sorted: { informativo: 2, notificaciones: 5, newsletters: 1 },
  uncertain: [
    {
      mailId: "m4",
      sender: "desconocido@ejemplo.com",
      subject: "Re: lo que hablamos",
      ask: "",
      deadline: null,
      folder: null,
      link: "https://mail.google.com/mail/u/0/#all/t4",
    },
  ],
};

/** A summary with nothing to act on. */
export const QUIET_SUMMARY: SummaryContent = {
  actionRequired: [],
  toReply: [],
  sorted: { newsletters: 3 },
  uncertain: [],
};

export const STORED_SUMMARIES: StoredSummary[] = [
  { id: "r2", date: "2026-12-08", content: FULL_SUMMARY, createdAt: new Date("2026-12-08T11:00:00Z") },
  { id: "r1", date: "2026-12-07", content: QUIET_SUMMARY, createdAt: new Date("2026-12-07T11:00:00Z") },
];
