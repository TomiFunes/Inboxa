import type { MailDeLaCorrida } from "@/lib/procesamiento/procesar-bandeja";
import type { ContenidoResumen, LineaResumen } from "./almacen";

/**
 * Reparte los mails de la corrida en las secciones del resumen.
 * "Requiere acción" y "Por responder" se muestran con cualquier confianza:
 * esos mails no salen de la bandeja, y es mejor ver de más que perderse algo.
 */
export function contenidoDeResumen(mails: MailDeLaCorrida[]): ContenidoResumen {
  const contenido: ContenidoResumen = {
    requiereAccion: [],
    porResponder: [],
    ordenados: {},
    dudosos: [],
  };
  for (const mail of mails) {
    if (mail.carpeta === "requiere_accion") {
      contenido.requiereAccion.push(aLinea(mail));
    } else if (mail.carpeta === "por_responder") {
      contenido.porResponder.push(aLinea(mail));
    } else if (mail.carpeta !== null && mail.confianza === "alta") {
      contenido.ordenados[mail.carpeta] = (contenido.ordenados[mail.carpeta] ?? 0) + 1;
    } else {
      contenido.dudosos.push(aLinea(mail));
    }
  }
  return contenido;
}

function aLinea(mail: MailDeLaCorrida): LineaResumen {
  return {
    mailId: mail.mailId,
    remitente: nombreDelRemitente(mail.remitente),
    asunto: mail.asunto,
    quePide: mail.quePide,
    plazo: mail.plazo,
    carpeta: mail.carpeta,
    enlace: mail.enlace,
  };
}

/** `Ana López <ana@x.com>` → `Ana López`; sin nombre, la dirección. */
export function nombreDelRemitente(de: string): string {
  const conNombre = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(de);
  if (!conNombre) return de.trim();
  return conNombre[1].trim() || conNombre[2].trim();
}

/** Día local ("YYYY-MM-DD") de un instante en la zona horaria del usuario. */
export function fechaLocal(instante: Date, zonaHoraria: string): string {
  // en-CA formatea las fechas como YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zonaHoraria,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instante);
}
