import type { Texts } from "./en";

// `satisfies Textos`: si falta o sobra una clave respecto de en.ts, o un texto
// con datos recibe otros parámetros, TypeScript da error y el build falla.
export const es = {
  home: {
    tagline: "Tu correo leído, ordenado y resumido antes de que empiece tu día.",
    signIn: "Entrar",
  },
  login: {
    title: "Entrar a Inboxa",
    subtitle: "Usá la cuenta de Google de tu trabajo.",
    googleError: "El inicio de sesión con Google no se completó. Probá de nuevo.",
    continueWithGoogle: "Continuar con Google",
    redirecting: "Redirigiendo a Google…",
    couldNotConnect: "No pudimos conectar con Google. Probá de nuevo.",
  },
  panel: {
    greeting: (name: string) => `Hola, ${name}`,
    summaryReady: (time: string) => `Tu resumen va a estar listo antes de las ${time}.`,
    signOut: "Cerrar sesión",
    signingOut: "Cerrando sesión…",
  },
  mail: {
    connectNotice: "Conectá tu Gmail para que Inboxa pueda ordenar tu correo cada mañana.",
    reconnectNotice: "Perdimos el acceso a tu Gmail. Volvé a conectarlo para seguir.",
    errorNotice: "No se completó la conexión con Gmail. Probá de nuevo.",
    connectGmail: "Conectar Gmail",
    reconnectGmail: "Volver a conectar Gmail",
    permissions: "Inboxa puede leer, etiquetar y mover tus mails. Nunca envía ni borra.",
    latestMails: "Últimos mails",
    noMails: "No te llegaron mails en las últimas 24 horas.",
    unknownSender: "(remitente desconocido)",
  },
  processNow: {
    button: "Procesar ahora",
    processing: "Procesando…",
    nothingNew: "No había mails nuevos para ordenar.",
    sortedCount: (n: number) => (n === 1 ? "Ordené 1 mail" : `Ordené ${n} mails`),
    uncertain: (n: number) =>
      n === 1 ? "1 dudoso (quedó en tu bandeja)" : `${n} dudosos (quedaron en tu bandeja)`,
    failed: (n: number) =>
      n === 1
        ? "1 no se pudo procesar; se reintenta en la próxima corrida."
        : `${n} no se pudieron procesar; se reintentan en la próxima corrida.`,
    configError: "La IA no está configurada. Revisá la configuración del servidor.",
    genericError: "No se pudo procesar. Probá de nuevo en unos minutos.",
  },
  folders: {
    requiere_accion: "Requiere acción",
    por_responder: "Por responder",
    informativo: "Informativo",
    administracion: "Administración",
    notificaciones: "Notificaciones",
    newsletters: "Newsletters y promociones",
    personal: "Personal",
  },
  summary: {
    label: "Resúmenes",
    subject: (n: number, date: string) => `Inboxa — ${n} para hacer hoy · ${date}`,
    subjectNothingUrgent: (date: string) => `Inboxa — nada urgente · ${date}`,
    actionRequired: "Requiere acción hoy",
    toReply: "Por responder (sin apuro)",
    sorted: "Lo que se ordenó solo",
    uncertain: "Dudosos (quedaron en tu bandeja)",
    nothingUrgent: "Nada urgente hoy.",
    open: "abrir",
    latest: "Último resumen",
    history: "Resúmenes anteriores",
    noSummaries: "Todavía no hay resúmenes. Procesá tu bandeja para tener el primero.",
    shortSummary: (n: number) => (n === 0 ? "nada urgente" : `${n} para hacer`),
    couldNotDeliver: "Ordené tu bandeja, pero no pude dejar el resumen.",
  },
  senders: {
    title: "Remitentes personales",
    explanation:
      "Los mails de estas direcciones van siempre a Personal y quedan en tu bandeja, salvo que pidan algo para hoy.",
    placeholder: "Dirección de correo",
    add: "Agregar",
    adding: "Agregando…",
    remove: "Quitar",
    empty: "Todavía no agregaste a nadie.",
    invalidEmail: "Eso no parece una dirección de correo.",
    limit: "Llegaste al límite de 200 direcciones.",
  },
  selector: {
    label: "Idioma",
    names: { en: "English", es: "Español" },
  },
} satisfies Texts;
