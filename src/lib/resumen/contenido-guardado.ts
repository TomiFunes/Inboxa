import { z } from "zod";
import type { ClaveCarpeta } from "@/lib/procesamiento/carpetas";
import type { ContenidoResumen, LineaResumen } from "./almacen";

/**
 * The exact shape of the JSON saved in `resumenes.contenido`. Its keys are
 * written as strings on purpose: renaming the code must not change what is
 * stored, the same way `@map` keeps the column names. Reading also validates,
 * so a row with any other shape fails loudly instead of rendering garbage.
 */

/** Folder keys as they are written inside the stored JSON. */
export const CLAVES_GUARDADAS = [
  "requiere_accion",
  "por_responder",
  "informativo",
  "administracion",
  "notificaciones",
  "newsletters",
  "personal",
] as const satisfies readonly ClaveCarpeta[];

const lineaGuardada = z.object({
  "mailId": z.string(),
  "remitente": z.string(),
  "asunto": z.string(),
  "quePide": z.string(),
  "plazo": z.string().nullable(),
  "carpeta": z.enum(CLAVES_GUARDADAS).nullable(),
  "enlace": z.string(),
});

const contenidoGuardado = z.object({
  "requiereAccion": z.array(lineaGuardada),
  "porResponder": z.array(lineaGuardada),
  // partialRecord: a summary only counts the folders that got mail.
  "ordenados": z.partialRecord(z.enum(CLAVES_GUARDADAS), z.number()),
  "dudosos": z.array(lineaGuardada),
});

export type ContenidoGuardado = z.infer<typeof contenidoGuardado>;
type LineaGuardada = z.infer<typeof lineaGuardada>;

function desdeLinea(l: LineaGuardada): LineaResumen {
  return {
    mailId: l["mailId"],
    remitente: l["remitente"],
    asunto: l["asunto"],
    quePide: l["quePide"],
    plazo: l["plazo"],
    carpeta: l["carpeta"],
    enlace: l["enlace"],
  };
}

function aLinea(l: LineaResumen): LineaGuardada {
  return {
    "mailId": l.mailId,
    "remitente": l.remitente,
    "asunto": l.asunto,
    "quePide": l.quePide,
    "plazo": l.plazo,
    "carpeta": l.carpeta,
    "enlace": l.enlace,
  };
}

/** Reads `resumenes.contenido`; throws if the row has any other shape. */
export function leerContenidoGuardado(json: unknown): ContenidoResumen {
  const leido = contenidoGuardado.safeParse(json);
  if (!leido.success) {
    throw new Error(`resumenes.contenido has an unknown shape: ${z.prettifyError(leido.error)}`);
  }
  const v = leido.data;
  return {
    requiereAccion: v["requiereAccion"].map(desdeLinea),
    porResponder: v["porResponder"].map(desdeLinea),
    ordenados: { ...v["ordenados"] },
    dudosos: v["dudosos"].map(desdeLinea),
  };
}

/** What `guardar` writes in `resumenes.contenido`. */
export function contenidoParaGuardar(contenido: ContenidoResumen): ContenidoGuardado {
  return {
    "requiereAccion": contenido.requiereAccion.map(aLinea),
    "porResponder": contenido.porResponder.map(aLinea),
    "ordenados": { ...contenido.ordenados },
    "dudosos": contenido.dudosos.map(aLinea),
  };
}
