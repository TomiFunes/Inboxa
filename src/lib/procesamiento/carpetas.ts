import type { Idioma } from "@/lib/idioma/idiomas";
import { textosDe } from "@/lib/idioma/textos";

/** Identificador estable de cada carpeta: la IA y la base usan esto, nunca el nombre. */
export type ClaveCarpeta =
  | "requiere_accion"
  | "por_responder"
  | "informativo"
  | "administracion"
  | "notificaciones"
  | "newsletters"
  | "personal";

/**
 * Una carpeta por defecto. No tiene nombre: el nombre visible depende del
 * idioma del perfil y sale de los diccionarios (`nombreDeCarpeta`).
 */
export type DefinicionCarpeta = {
  clave: ClaveCarpeta;
  /** El criterio que lee la IA para decidir si un mail va acá. */
  descripcion: string;
  /** Si es true, la conversación se etiqueta pero no sale de la bandeja. */
  quedaEnBandeja: boolean;
  orden: number;
};

/**
 * Las carpetas con las que arranca cada usuario (tabla del spec de la Fase 3,
 * más "personal"). Una carpeta nueva va al final: `asegurarCarpetas` no cambia
 * el orden de las que ya existen en la base.
 */
export const CARPETAS_POR_DEFECTO: readonly DefinicionCarpeta[] = [
  {
    clave: "requiere_accion",
    descripcion:
      "pide hacer algo hoy o tiene un plazo cercano: aprobar, pagar, firmar, confirmar, entregar, asistir",
    quedaEnBandeja: true,
    orden: 1,
  },
  {
    clave: "por_responder",
    descripcion:
      "una persona espera una respuesta, pero sin urgencia ni plazo cercano",
    quedaEnBandeja: false,
    orden: 2,
  },
  {
    clave: "informativo",
    descripcion:
      "comunicaciones de personas o del equipo que conviene leer pero no piden nada: novedades, minutas, avisos internos",
    quedaEnBandeja: false,
    orden: 3,
  },
  {
    clave: "administracion",
    descripcion: "facturas, pagos, recibos, contratos, impuestos y RR. HH.",
    quedaEnBandeja: false,
    orden: 4,
  },
  {
    clave: "notificaciones",
    descripcion:
      "avisos automáticos de sistemas y alertas: herramientas, servicios, seguridad, envíos, calendario",
    quedaEnBandeja: false,
    orden: 5,
  },
  {
    clave: "newsletters",
    descripcion: "boletines, publicidad, promociones y marketing",
    quedaEnBandeja: false,
    orden: 6,
  },
  {
    clave: "personal",
    descripcion:
      "una persona cercana le escribe a la persona sobre asuntos personales, no de trabajo: pareja, familia, amigos, su propia búsqueda laboral (respuestas a postulaciones) o documentos y datos propios (CV, DNI, turnos médicos)",
    quedaEnBandeja: true,
    orden: 7,
  },
];

/** Nombre visible de la carpeta en el idioma pedido. */
export function nombreDeCarpeta(clave: ClaveCarpeta, idioma: Idioma): string {
  return textosDe(idioma).carpetas[clave];
}

/** Nombre de la etiqueta en el proveedor: todo bajo "Inboxa/" para no chocar con las del usuario. */
export function nombreDeEtiqueta(clave: ClaveCarpeta, idioma: Idioma): string {
  return `Inboxa/${nombreDeCarpeta(clave, idioma)}`;
}
