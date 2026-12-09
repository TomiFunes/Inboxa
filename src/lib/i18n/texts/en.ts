// Textos en inglés: la FUENTE DE VERDAD. El tipo `Textos` sale de este objeto,
// así que agregar una clave acá obliga a traducirla en es.ts (si no, el build
// falla). Los textos con datos son funciones: TypeScript verifica los parámetros.

import type { FolderKey } from "@/lib/processing/folders";

export const en = {
  home: {
    tagline: "Your email read, sorted and summarized before your day begins.",
    signIn: "Sign in",
  },
  login: {
    title: "Sign in to Inboxa",
    subtitle: "Use your work Google account.",
    googleError: "Signing in with Google didn't finish. Please try again.",
    continueWithGoogle: "Continue with Google",
    redirecting: "Redirecting to Google…",
    couldNotConnect: "We couldn't connect to Google. Please try again.",
  },
  panel: {
    greeting: (name: string) => `Hello, ${name}`,
    summaryReady: (time: string) => `Your summary will be ready before ${time}.`,
    signOut: "Sign out",
    signingOut: "Signing out…",
  },
  mail: {
    connectNotice: "Connect your Gmail so Inboxa can sort your email every morning.",
    reconnectNotice: "We lost access to your Gmail. Reconnect it to continue.",
    errorNotice: "The Gmail connection didn't finish. Please try again.",
    connectGmail: "Connect Gmail",
    reconnectGmail: "Reconnect Gmail",
    permissions: "Inboxa can read, label and move your emails. It never sends or deletes.",
    latestMails: "Latest emails",
    noMails: "You didn't get any emails in the last 24 hours.",
    unknownSender: "(unknown sender)",
  },
  // Botón "Procesar ahora" del panel y su resultado.
  processNow: {
    button: "Process now",
    processing: "Processing…",
    nothingNew: "There were no new emails to sort.",
    sortedCount: (n: number) => (n === 1 ? "Sorted 1 email" : `Sorted ${n} emails`),
    uncertain: (n: number) => `${n} uncertain (left in your inbox)`,
    failed: (n: number) =>
      n === 1
        ? "1 couldn't be processed; it'll be retried next run."
        : `${n} couldn't be processed; they'll be retried next run.`,
    configError: "The AI isn't configured. Check the server settings.",
    genericError: "Couldn't process right now. Try again in a few minutes.",
  },
  // Nombres de las carpetas (y de las etiquetas "Inboxa/…" en Gmail).
  folders: {
    requiere_accion: "Action required",
    por_responder: "To reply",
    informativo: "FYI",
    administracion: "Admin",
    notificaciones: "Notifications",
    newsletters: "Newsletters & promotions",
    personal: "Personal",
  } satisfies Record<FolderKey, string>,
  // El resumen que Inboxa deja en la bandeja (idioma del perfil) y su historial en el panel.
  summary: {
    label: "Summaries",
    subject: (n: number, date: string) => `Inboxa — ${n} to act on today · ${date}`,
    subjectNothingUrgent: (date: string) => `Inboxa — nothing urgent · ${date}`,
    actionRequired: "Requires action today",
    toReply: "To reply (no rush)",
    sorted: "Sorted automatically",
    uncertain: "Not sure (left in your inbox)",
    nothingUrgent: "Nothing urgent today.",
    open: "open",
    latest: "Latest summary",
    history: "Previous summaries",
    noSummaries: "No summaries yet. Process your inbox to get the first one.",
    shortSummary: (n: number) => (n === 0 ? "nothing urgent" : `${n} to act on`),
    couldNotDeliver: "I sorted your inbox, but couldn't leave the summary.",
  },
  // Direcciones que el usuario marca como personales (sección del panel).
  senders: {
    title: "Personal senders",
    explanation:
      "Emails from these addresses always go to Personal and stay in your inbox, unless they need action today.",
    placeholder: "Email address",
    add: "Add",
    adding: "Adding…",
    remove: "Remove",
    empty: "You haven't added anyone yet.",
    invalidEmail: "That doesn't look like an email address.",
    limit: "You've reached the limit of 200 addresses.",
  },
  selector: {
    label: "Language",
    // Cada idioma se nombra en su propio idioma: no se traduce.
    names: { en: "English", es: "Español" },
  },
};

export type Texts = typeof en;
