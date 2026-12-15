import type { Confidence } from "@/lib/ai/classifier";
import type { HistoryFilter } from "@/lib/history/group";
import type { HistoryEntry } from "@/lib/history/queries";
import type { Language } from "@/lib/i18n/languages";
import type { Mail } from "@/lib/mail/types";
import type { RunMail } from "@/lib/processing/process-inbox";
import { DEFAULT_FOLDERS, type FolderKey } from "@/lib/processing/folders";
import type { FolderSetting } from "@/lib/processing/store";
import type { RunState } from "@/lib/schedule/run-state";
import type { PersonalSender } from "@/lib/senders/store";
import { buildSummaryContent, localDate } from "@/lib/summary/content";
import type { StoredSummary } from "@/lib/summary/store";

/**
 * Sample data for the public demo (`/demo`): a fictional person at a fictional
 * company, made-up people and `example.com` addresses. Pure: no session, no
 * database, no mail provider. Dates are relative to `now`, so the demo never
 * looks old.
 */

/** Fixed offset, no daylight saving time: the demo's clock math stays simple. */
export const DEMO_TIME_ZONE = "America/Argentina/Buenos_Aires";
const OFFSET = "-03:00";
export const DEMO_WORK_START = "09:00";
const RUN_AT = "08:31";
/** Where the demo's "open" links go: the visitor stays in the demo. */
const DEMO_LINK = "/demo/history";

type Text = Record<Language, string>;

type Sample = {
  /** 0 = today's run, 1 = yesterday's... */
  day: number;
  /** Received at, local "HH:MM" of that day (only today's are listed in the inbox). */
  received: string;
  name: string;
  email: string;
  /** What the AI chose (null: no folder fits). */
  folder: FolderKey | null;
  confidence: Confidence;
  subject: Text;
  ask?: Text;
  deadline?: Text;
  /** Arrived after today's run: in the inbox, not yet processed. */
  afterRun?: boolean;
};

const SAMPLES: Sample[] = [
  // Today
  { day: 0, received: "09:47", name: "Priya Nair", email: "priya.nair", folder: "personal", confidence: "high", afterRun: true,
    subject: { en: "Lunch on Thursday?", es: "¿Almorzamos el jueves?" } },
  { day: 0, received: "09:12", name: "Laura Chen", email: "laura.chen", folder: "action_required", confidence: "high", afterRun: true,
    subject: { en: "Re: Q1 budget for approval", es: "Re: Presupuesto del Q1 para aprobar" } },
  { day: 0, received: "08:05", name: "Laura Chen", email: "laura.chen", folder: "action_required", confidence: "high",
    subject: { en: "Q1 budget for approval", es: "Presupuesto del Q1 para aprobar" },
    ask: { en: "Approve the Q1 budget", es: "Aprobar el presupuesto del Q1" },
    deadline: { en: "Friday", es: "el viernes" } },
  { day: 0, received: "07:40", name: "Billing", email: "billing", folder: "action_required", confidence: "high",
    subject: { en: "Invoice #2041 is due today", es: "La factura 2041 vence hoy" },
    ask: { en: "Pay invoice #2041", es: "Pagar la factura 2041" },
    deadline: { en: "today", es: "hoy" } },
  { day: 0, received: "07:12", name: "Diego Ruiz", email: "diego.ruiz", folder: "to_reply", confidence: "high",
    subject: { en: "Feedback on the onboarding draft", es: "Comentarios sobre el borrador de onboarding" },
    ask: { en: "Send your comments on the draft", es: "Enviar tus comentarios sobre el borrador" } },
  { day: 0, received: "06:00", name: "Calendar", email: "calendar", folder: "notifications", confidence: "high",
    subject: { en: "Reminder: design review at 15:00", es: "Recordatorio: revisión de diseño a las 15:00" } },
  { day: 0, received: "05:30", name: "IT Alerts", email: "it-alerts", folder: "notifications", confidence: "high",
    subject: { en: "New sign-in to your account", es: "Nuevo inicio de sesión en tu cuenta" } },
  { day: 0, received: "03:15", name: "People Team", email: "people", folder: "admin", confidence: "high",
    subject: { en: "Your December payslip", es: "Tu recibo de sueldo de diciembre" } },
  { day: 0, received: "01:10", name: "Marta Gil", email: "marta.gil", folder: "fyi", confidence: "medium",
    subject: { en: "Notes from Monday's all-hands", es: "Minuta de la reunión general del lunes" } },
  { day: 0, received: "00:40", name: "The Weekly Brief", email: "news", folder: "newsletters", confidence: "high",
    subject: { en: "This week in design", es: "Esta semana en diseño" } },
  { day: 0, received: "00:15", name: "Jordan Lee", email: "jordan.lee", folder: null, confidence: "low",
    subject: { en: "Quick question", es: "Una consulta rápida" },
    ask: { en: "Answer Jordan's question", es: "Responder la consulta de Jordan" } },
  // Yesterday
  { day: 1, received: "08:10", name: "Ana Torres", email: "ana.torres", folder: "action_required", confidence: "high",
    subject: { en: "Sign the supplier contract", es: "Firmar el contrato con el proveedor" },
    ask: { en: "Sign the supplier contract", es: "Firmar el contrato con el proveedor" },
    deadline: { en: "tomorrow", es: "mañana" } },
  { day: 1, received: "07:30", name: "Shipping", email: "shipping", folder: "notifications", confidence: "high",
    subject: { en: "Your order has shipped", es: "Tu pedido fue despachado" } },
  { day: 1, received: "06:45", name: "Product Digest", email: "digest", folder: "newsletters", confidence: "high",
    subject: { en: "Five tools we loved this month", es: "Cinco herramientas que nos gustaron este mes" } },
  { day: 1, received: "05:20", name: "Accounting", email: "accounting", folder: "admin", confidence: "high",
    subject: { en: "Receipt for your December subscription", es: "Recibo de tu suscripción de diciembre" } },
  { day: 1, received: "02:05", name: "Kenji Sato", email: "kenji.sato", folder: "to_reply", confidence: "medium",
    subject: { en: "Intro: a designer for the new site", es: "Presentación: una diseñadora para el sitio nuevo" },
    ask: { en: "Tell Kenji whether to set up a call", es: "Decirle a Kenji si arma una llamada" } },
  { day: 1, received: "00:30", name: "Priya Nair", email: "priya.nair", folder: "personal", confidence: "high",
    subject: { en: "Photos from the weekend", es: "Fotos del fin de semana" } },
  // Two days ago
  { day: 2, received: "08:00", name: "Sofía Herrera", email: "sofia.herrera", folder: "action_required", confidence: "high",
    subject: { en: "Confirm your seat at the workshop", es: "Confirmá tu lugar en el taller" },
    ask: { en: "Confirm attendance at the workshop", es: "Confirmar asistencia al taller" },
    deadline: { en: "Wednesday", es: "el miércoles" } },
  { day: 2, received: "07:15", name: "Laura Chen", email: "laura.chen", folder: "fyi", confidence: "high",
    subject: { en: "Team update: two new hires", es: "Novedades del equipo: dos incorporaciones" } },
  { day: 2, received: "04:50", name: "Status", email: "status", folder: "notifications", confidence: "high",
    subject: { en: "Scheduled maintenance on Saturday", es: "Mantenimiento programado el sábado" } },
  { day: 2, received: "01:25", name: "Offers", email: "offers", folder: "newsletters", confidence: "medium",
    subject: { en: "20% off annual plans", es: "20% de descuento en los planes anuales" } },
  // Three days ago
  { day: 3, received: "08:20", name: "Diego Ruiz", email: "diego.ruiz", folder: "to_reply", confidence: "high",
    subject: { en: "Could you look at my slides?", es: "¿Podés mirar mis diapositivas?" },
    ask: { en: "Review Diego's slides", es: "Revisar las diapositivas de Diego" } },
  { day: 3, received: "06:30", name: "Billing", email: "billing", folder: "admin", confidence: "high",
    subject: { en: "Invoice #2017 paid", es: "Factura 2017 pagada" } },
  { day: 3, received: "03:40", name: "Security", email: "security", folder: "notifications", confidence: "low",
    subject: { en: "Unusual activity report", es: "Informe de actividad inusual" } },
  { day: 3, received: "00:50", name: "Marta Gil", email: "marta.gil", folder: "fyi", confidence: "high",
    subject: { en: "The office is closed on Friday", es: "La oficina cierra el viernes" } },
];

const DAYS = 4;

/** The demo's "now": 10:00 on the visitor's current day, in the demo zone. */
export function demoNow(real: Date): Date {
  return new Date(`${localDate(real, DEMO_TIME_ZONE)}T10:00:00${OFFSET}`);
}

export function demoUser(): { name: string } {
  return { name: "Alex Moreno" };
}

/** Today's automatic run: done at 08:31; it is 10:00 and work started at 09:00. */
export function demoRunState(): RunState {
  return { kind: "done", at: RUN_AT, runMinutes: 8 * 60 + 30, startMinutes: 9 * 60, nowMinutes: 10 * 60 };
}

/** Newsletters is off, to show what a folder that is off does. */
export function demoFolderSettings(): FolderSetting[] {
  return DEFAULT_FOLDERS.map((f) => ({
    key: f.key,
    active: f.key !== "newsletters",
    staysInInbox: f.staysInInbox,
  }));
}

export function demoSenders(): PersonalSender[] {
  return [{ id: "demo-sender-1", email: "priya.nair@example.com" }];
}

function dayOf(now: Date, day: number): string {
  return localDate(new Date(now.getTime() - day * 86_400_000), DEMO_TIME_ZONE);
}

function at(now: Date, day: number, time: string, seconds = 0): Date {
  const date = new Date(`${dayOf(now, day)}T${time}:00${OFFSET}`);
  return new Date(date.getTime() + seconds * 1000);
}

function idOf(sample: Sample): string {
  return `demo-${SAMPLES.indexOf(sample) + 1}`;
}

function from(sample: Sample): string {
  return `${sample.name} <${sample.email}@example.com>`;
}

const processed = SAMPLES.filter((s) => !s.afterRun);

/** What Inboxa did with a sample, by the same rules as a real run. */
function outcome(sample: Sample): { folder: FolderKey | null; moved: boolean } {
  const setting = demoFolderSettings().find((f) => f.key === sample.folder);
  if (!setting || !setting.active) return { folder: null, moved: false };
  return { folder: sample.folder, moved: sample.confidence === "high" && !setting.staysInInbox };
}

/** The History page's entries, with its folder filter applied. */
export function demoHistory(language: Language, now: Date, filter: HistoryFilter = null): HistoryEntry[] {
  // Within a run, the samples are listed newest first: later ones were processed first.
  const entries = processed.map((sample): HistoryEntry => {
    const index = processed.filter((s) => s.day === sample.day).indexOf(sample);
    return {
      id: idOf(sample),
      sender: from(sample),
      subject: sample.subject[language],
      processedAt: at(now, sample.day, RUN_AT, 30 - index),
      ...outcome(sample),
      confidence: sample.confidence,
      ask: sample.ask?.[language] ?? "",
      deadline: sample.deadline?.[language] ?? null,
      link: null,
    };
  });
  if (filter === null) return entries;
  return entries.filter((e) => (filter === "none" ? e.folder === null : e.folder === filter));
}

export function demoSummaries(language: Language, now: Date): StoredSummary[] {
  return Array.from({ length: DAYS }, (_, day) => {
    const mails: RunMail[] = processed
      // An email in a folder that is off stays out of the summary, as in a real run.
      .filter((s) => s.day === day && (s.folder === null || outcome(s).folder !== null))
      .map((s) => ({
        mailId: idOf(s),
        sender: from(s),
        subject: s.subject[language],
        folder: outcome(s).folder,
        confidence: s.confidence,
        ask: s.ask?.[language] ?? "",
        deadline: s.deadline?.[language] ?? null,
        link: DEMO_LINK,
      }));
    return {
      id: `demo-summary-${day}`,
      date: dayOf(now, day),
      content: buildSummaryContent(mails),
      createdAt: at(now, day, RUN_AT, 45),
    };
  });
}

/**
 * Today's inbox, newest first: what arrived after the run, and what the run left
 * in it (an email moved out of the inbox is not listed, as in the real panel).
 */
export function demoMails(language: Language, now: Date): Mail[] {
  return SAMPLES.filter((s) => s.day === 0 && (s.afterRun || !outcome(s).moved)).map((sample) => ({
    id: idOf(sample),
    threadId: idOf(sample),
    from: from(sample),
    subject: sample.subject[language],
    date: at(now, 0, sample.received),
    snippet: "",
    bodyText: "",
    folders: [],
    link: DEMO_LINK,
  }));
}
