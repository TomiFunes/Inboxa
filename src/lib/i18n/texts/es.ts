import type { Texts } from "./en";

// `satisfies Texts`: if a key is missing or extra compared to en.ts, or a text
// with data gets other parameters, TypeScript gives an error and the build fails.
export const es = {
  home: {
    headline: "Tu correo, ordenado y resumido antes de que empiece tu día.",
    explainer:
      "Inboxa lee tus mails nuevos, los ordena en carpetas y te deja un resumen 30 minutos antes de tu hora de entrada. Nunca envía nada en tu nombre.",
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
    signOut: "Cerrar sesión",
    signingOut: "Cerrando sesión…",
  },
  nav: {
    label: "Secciones",
    today: "Hoy",
    settings: "Ajustes",
  },
  runStatus: {
    doneToday: (time: string) => `Inboxa ordenó tu bandeja hoy a las ${time}.`,
    running: "Inboxa está ordenando tu bandeja en este momento.",
    later: (time: string) => `Inboxa va a ordenar tu bandeja hoy desde las ${time}.`,
    soon: "Inboxa va a ordenar tu bandeja en los próximos minutos.",
    failed: "La corrida automática de hoy falló. Podés hacerla ahora con Procesar ahora.",
    failedReconnect: "La corrida automática de hoy no pudo acceder a tu Gmail.",
    nextTomorrow: (time: string) => `Próxima corrida: mañana desde las ${time}.`,
    invalid: "Revisá tu hora de entrada y tu zona horaria en Ajustes.",
    trackStart: "Tu jornada",
  },
  mail: {
    connectNotice: "Conectá tu Gmail para que Inboxa pueda ordenar tu correo cada mañana.",
    reconnectNotice: "Perdimos el acceso a tu Gmail. Volvé a conectarlo para seguir.",
    errorNotice: "No se completó la conexión con Gmail. Probá de nuevo.",
    connectGmail: "Conectar Gmail",
    reconnectGmail: "Volver a conectar Gmail",
    permissions: "Inboxa puede leer, etiquetar y mover tus mails. Nunca envía ni borra.",
    latestMails: "Recibidos en las últimas 24 horas",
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
    action_required: "Requiere acción",
    to_reply: "Por responder",
    fyi: "Informativo",
    admin: "Administración",
    notifications: "Notificaciones",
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
  schedule: {
    title: "Corrida automática",
    workStartTime: "Hora de entrada",
    timeZone: "Zona horaria",
    help: "Inboxa ordena tu bandeja y deja el resumen 30 minutos antes de esta hora, todos los días. Si la cambiás después de la corrida de hoy, vale desde mañana.",
    save: "Guardar",
    saving: "Guardando…",
    saved: "Guardado.",
    browserZone: "La zona horaria de tu navegador:",
    useBrowserZone: "Usarla",
    invalidTime: "Escribí una hora como 09:00.",
    invalidZone: "Elegí una zona horaria de la lista.",
  },
  selector: {
    label: "Idioma",
    names: { en: "English", es: "Español" },
  },
} satisfies Texts;
