import type { Textos } from "./en";

// `satisfies Textos`: si falta o sobra una clave respecto de en.ts, o un texto
// con datos recibe otros parámetros, TypeScript da error y el build falla.
export const es = {
  inicio: {
    lema: "Tu correo leído, ordenado y resumido antes de que empiece tu día.",
    entrar: "Entrar",
  },
  login: {
    titulo: "Entrar a Inboxa",
    subtitulo: "Usá la cuenta de Google de tu trabajo.",
    errorGoogle: "El inicio de sesión con Google no se completó. Probá de nuevo.",
    continuarConGoogle: "Continuar con Google",
    redirigiendo: "Redirigiendo a Google…",
    noPudimosConectar: "No pudimos conectar con Google. Probá de nuevo.",
  },
  panel: {
    saludo: (nombre: string) => `Hola, ${nombre}`,
    resumenListo: (hora: string) => `Tu resumen va a estar listo antes de las ${hora}.`,
    cerrarSesion: "Cerrar sesión",
    cerrandoSesion: "Cerrando sesión…",
  },
  correo: {
    avisoNuevo: "Conectá tu Gmail para que Inboxa pueda ordenar tu correo cada mañana.",
    avisoReconectar: "Perdimos el acceso a tu Gmail. Volvé a conectarlo para seguir.",
    avisoError: "No se completó la conexión con Gmail. Probá de nuevo.",
    conectarGmail: "Conectar Gmail",
    reconectarGmail: "Volver a conectar Gmail",
    permisos: "Inboxa puede leer, etiquetar y mover tus mails. Nunca envía ni borra.",
    ultimosMails: "Últimos mails",
    sinMails: "No te llegaron mails en las últimas 24 horas.",
    remitenteDesconocido: "(remitente desconocido)",
  },
  procesar: {
    boton: "Procesar ahora",
    procesando: "Procesando…",
    sinNovedades: "No había mails nuevos para ordenar.",
    ordene: (n: number) => (n === 1 ? "Ordené 1 mail" : `Ordené ${n} mails`),
    dudosos: (n: number) =>
      n === 1 ? "1 dudoso (quedó en tu bandeja)" : `${n} dudosos (quedaron en tu bandeja)`,
    fallidos: (n: number) =>
      n === 1
        ? "1 no se pudo procesar; se reintenta en la próxima corrida."
        : `${n} no se pudieron procesar; se reintentan en la próxima corrida.`,
    errorConfiguracion: "La IA no está configurada. Revisá la configuración del servidor.",
    errorGenerico: "No se pudo procesar. Probá de nuevo en unos minutos.",
  },
  carpetas: {
    requiere_accion: "Requiere acción",
    por_responder: "Por responder",
    informativo: "Informativo",
    administracion: "Administración",
    notificaciones: "Notificaciones",
    newsletters: "Newsletters y promociones",
    personal: "Personal",
  },
  resumen: {
    etiqueta: "Resúmenes",
    asunto: (n: number, fecha: string) => `Inboxa — ${n} para hacer hoy · ${fecha}`,
    asuntoSinUrgentes: (fecha: string) => `Inboxa — nada urgente · ${fecha}`,
    requiereAccion: "Requiere acción hoy",
    porResponder: "Por responder (sin apuro)",
    ordenados: "Lo que se ordenó solo",
    dudosos: "Dudosos (quedaron en tu bandeja)",
    nadaUrgente: "Nada urgente hoy.",
    abrir: "abrir",
    ultimo: "Último resumen",
    historial: "Resúmenes anteriores",
    sinResumenes: "Todavía no hay resúmenes. Procesá tu bandeja para tener el primero.",
    resumenCorto: (n: number) => (n === 0 ? "nada urgente" : `${n} para hacer`),
    noSePudoEntregar: "Ordené tu bandeja, pero no pude dejar el resumen.",
  },
  remitentes: {
    titulo: "Remitentes personales",
    explicacion:
      "Los mails de estas direcciones van siempre a Personal y quedan en tu bandeja, salvo que pidan algo para hoy.",
    placeholder: "Dirección de correo",
    agregar: "Agregar",
    agregando: "Agregando…",
    quitar: "Quitar",
    vacio: "Todavía no agregaste a nadie.",
    emailInvalido: "Eso no parece una dirección de correo.",
    tope: "Llegaste al límite de 200 direcciones.",
  },
  selector: {
    etiqueta: "Idioma",
    nombres: { en: "English", es: "Español" },
  },
} satisfies Textos;
