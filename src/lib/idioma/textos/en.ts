// Textos en inglés: la FUENTE DE VERDAD. El tipo `Textos` sale de este objeto,
// así que agregar una clave acá obliga a traducirla en es.ts (si no, el build
// falla). Los textos con datos son funciones: TypeScript verifica los parámetros.

import type { ClaveCarpeta } from "@/lib/procesamiento/carpetas";

export const en = {
  inicio: {
    lema: "Your email read, sorted and summarized before your day begins.",
    entrar: "Sign in",
  },
  login: {
    titulo: "Sign in to Inboxa",
    subtitulo: "Use your work Google account.",
    errorGoogle: "Signing in with Google didn't finish. Please try again.",
    continuarConGoogle: "Continue with Google",
    redirigiendo: "Redirecting to Google…",
    noPudimosConectar: "We couldn't connect to Google. Please try again.",
  },
  panel: {
    saludo: (nombre: string) => `Hello, ${nombre}`,
    resumenListo: (hora: string) => `Your summary will be ready before ${hora}.`,
    cerrarSesion: "Sign out",
    cerrandoSesion: "Signing out…",
  },
  correo: {
    avisoNuevo: "Connect your Gmail so Inboxa can sort your email every morning.",
    avisoReconectar: "We lost access to your Gmail. Reconnect it to continue.",
    avisoError: "The Gmail connection didn't finish. Please try again.",
    conectarGmail: "Connect Gmail",
    reconectarGmail: "Reconnect Gmail",
    permisos: "Inboxa can read, label and move your emails. It never sends or deletes.",
    ultimosMails: "Latest emails",
    sinMails: "You didn't get any emails in the last 24 hours.",
    remitenteDesconocido: "(unknown sender)",
  },
  // Botón "Procesar ahora" del panel y su resultado.
  procesar: {
    boton: "Process now",
    procesando: "Processing…",
    sinNovedades: "There were no new emails to sort.",
    ordene: (n: number) => (n === 1 ? "Sorted 1 email" : `Sorted ${n} emails`),
    dudosos: (n: number) => `${n} uncertain (left in your inbox)`,
    fallidos: (n: number) =>
      n === 1
        ? "1 couldn't be processed; it'll be retried next run."
        : `${n} couldn't be processed; they'll be retried next run.`,
    errorConfiguracion: "The AI isn't configured. Check the server settings.",
    errorGenerico: "Couldn't process right now. Try again in a few minutes.",
  },
  // Nombres de las carpetas (y de las etiquetas "Inboxa/…" en Gmail).
  carpetas: {
    requiere_accion: "Action required",
    por_responder: "To reply",
    informativo: "FYI",
    administracion: "Admin",
    notificaciones: "Notifications",
    newsletters: "Newsletters & promotions",
    personal: "Personal",
  } satisfies Record<ClaveCarpeta, string>,
  // El resumen que Inboxa deja en la bandeja (idioma del perfil) y su historial en el panel.
  resumen: {
    etiqueta: "Summaries",
    asunto: (n: number, fecha: string) => `Inboxa — ${n} to act on today · ${fecha}`,
    asuntoSinUrgentes: (fecha: string) => `Inboxa — nothing urgent · ${fecha}`,
    requiereAccion: "Requires action today",
    porResponder: "To reply (no rush)",
    ordenados: "Sorted automatically",
    dudosos: "Not sure (left in your inbox)",
    nadaUrgente: "Nothing urgent today.",
    abrir: "open",
    ultimo: "Latest summary",
    historial: "Previous summaries",
    sinResumenes: "No summaries yet. Process your inbox to get the first one.",
    resumenCorto: (n: number) => (n === 0 ? "nothing urgent" : `${n} to act on`),
    noSePudoEntregar: "I sorted your inbox, but couldn't leave the summary.",
  },
  // Direcciones que el usuario marca como personales (sección del panel).
  remitentes: {
    titulo: "Personal senders",
    explicacion:
      "Emails from these addresses always go to Personal and stay in your inbox, unless they need action today.",
    placeholder: "Email address",
    agregar: "Add",
    agregando: "Adding…",
    quitar: "Remove",
    vacio: "You haven't added anyone yet.",
    emailInvalido: "That doesn't look like an email address.",
    tope: "You've reached the limit of 200 addresses.",
  },
  selector: {
    etiqueta: "Language",
    // Cada idioma se nombra en su propio idioma: no se traduce.
    nombres: { en: "English", es: "Español" },
  },
};

export type Textos = typeof en;
