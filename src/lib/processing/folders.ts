import type { Language } from "@/lib/i18n/languages";
import { textsFor } from "@/lib/i18n/texts";

/** Identificador estable de cada carpeta: la IA y la base usan esto, nunca el nombre. */
export const FOLDER_KEYS = [
  "action_required",
  "to_reply",
  "fyi",
  "admin",
  "notifications",
  "newsletters",
  "personal",
] as const;
export type FolderKey = (typeof FOLDER_KEYS)[number];

/**
 * Checks a key read from the database. An old (Spanish) key means the data
 * migration was not applied: stop before creating duplicate folders.
 */
export function parseFolderKey(value: string): FolderKey {
  if ((FOLDER_KEYS as readonly string[]).includes(value)) return value as FolderKey;
  throw new Error(
    `Unknown folder key "${value}": apply the pending migrations with npx prisma migrate deploy.`,
  );
}

/**
 * Una carpeta por defecto. No tiene nombre: el nombre visible depende del
 * idioma del perfil y sale de los diccionarios (`nombreDeCarpeta`).
 */
export type FolderDefinition = {
  key: FolderKey;
  /** El criterio que lee la IA para decidir si un mail va acá. */
  description: string;
  /** Si es true, la conversación se etiqueta pero no sale de la bandeja. */
  staysInInbox: boolean;
  position: number;
};

/**
 * Las carpetas con las que arranca cada usuario (tabla del spec de la Fase 3,
 * más "personal"). Una carpeta nueva va al final: `asegurarCarpetas` no cambia
 * el orden de las que ya existen en la base.
 */
export const DEFAULT_FOLDERS: readonly FolderDefinition[] = [
  {
    key: "action_required",
    description:
      "pide hacer algo hoy o tiene un plazo cercano: aprobar, pagar, firmar, confirmar, entregar, asistir",
    staysInInbox: true,
    position: 1,
  },
  {
    key: "to_reply",
    description:
      "una persona espera una respuesta, pero sin urgencia ni plazo cercano",
    staysInInbox: false,
    position: 2,
  },
  {
    key: "fyi",
    description:
      "comunicaciones de personas o del equipo que conviene leer pero no piden nada: novedades, minutas, avisos internos",
    staysInInbox: false,
    position: 3,
  },
  {
    key: "admin",
    description: "facturas, pagos, recibos, contratos, impuestos y RR. HH.",
    staysInInbox: false,
    position: 4,
  },
  {
    key: "notifications",
    description:
      "avisos automáticos de sistemas y alertas: herramientas, servicios, seguridad, envíos, calendario, turnos",
    staysInInbox: false,
    position: 5,
  },
  {
    key: "newsletters",
    description: "boletines, publicidad, promociones y marketing",
    staysInInbox: false,
    position: 6,
  },
  {
    key: "personal",
    description:
      "escrito por una persona, no por un sistema, sobre la vida personal de quien lo recibe y no sobre su trabajo: pareja, familia, amigos; también las respuestas a sus postulaciones de empleo",
    staysInInbox: true,
    position: 7,
  },
];

/** Nombre visible de la carpeta en el idioma pedido. */
export function folderName(key: FolderKey, language: Language): string {
  return textsFor(language).folders[key];
}

/** Nombre de la etiqueta en el proveedor: todo bajo "Inboxa/" para no chocar con las del usuario. */
export function labelName(key: FolderKey, language: Language): string {
  return `Inboxa/${folderName(key, language)}`;
}
