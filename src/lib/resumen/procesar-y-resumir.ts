import type { Idioma } from "@/lib/idioma/idiomas";
import {
  procesarBandeja,
  type DependenciasProcesamiento,
  type ResultadoProcesamiento,
} from "@/lib/procesamiento/procesar-bandeja";
import type { AlmacenProcesamiento } from "@/lib/procesamiento/almacen";
import type { AlmacenResumenes } from "./almacen";
import { entregarResumen, type UsuarioDelResumen } from "./entregar-resumen";

export type ResultadoCorrida = {
  procesamiento: ResultadoProcesamiento;
  resumen: "entregado" | "sin-mails" | "fallo";
};

/**
 * Una corrida completa: ordena la bandeja y deja el resumen. Lo usan el botón
 * "Procesar ahora" y, en la Fase 4, el worker programado.
 * Los errores al ordenar se propagan como siempre. Si falla solo el resumen,
 * la bandeja ya quedó ordenada: se avisa con `resumen: "fallo"`, sin cortar.
 */
export async function procesarYResumir(
  usuario: UsuarioDelResumen,
  idioma: Idioma,
  deps: DependenciasProcesamiento & { almacenResumenes: AlmacenResumenes },
): Promise<ResultadoCorrida> {
  const procesamiento = await procesarBandeja(usuario.id, idioma, {
    ...deps,
    almacen: sinLosResumenes(deps.almacen, deps.almacenResumenes),
  });
  if (procesamiento.mails.length === 0) return { procesamiento, resumen: "sin-mails" };
  try {
    await entregarResumen(usuario, idioma, procesamiento.mails, {
      conector: deps.conector,
      almacen: deps.almacenResumenes,
      ahora: deps.ahora,
    });
    return { procesamiento, resumen: "entregado" };
  } catch (error) {
    console.error("[resumen] no se pudo entregar", error);
    return { procesamiento, resumen: "fallo" };
  }
}

/**
 * Los resúmenes que dejó Inboxa quedan en la bandeja de entrada: para el
 * orquestador cuentan como "ya procesados", así no se clasifican (ni se
 * mueven, ni generan un resumen del resumen).
 */
function sinLosResumenes(
  almacen: AlmacenProcesamiento,
  resumenes: AlmacenResumenes,
): AlmacenProcesamiento {
  return {
    asegurarCarpetas: (usuarioId) => almacen.asegurarCarpetas(usuarioId),
    guardarIdEnProveedor: (carpetaId, id) => almacen.guardarIdEnProveedor(carpetaId, id),
    hilosConRequiereAccion: (usuarioId, hiloIds) =>
      almacen.hilosConRequiereAccion(usuarioId, hiloIds),
    guardarProcesado: (usuarioId, registro) => almacen.guardarProcesado(usuarioId, registro),
    mailsYaProcesados: async (usuarioId, mailIds) => {
      const [procesados, insertados] = await Promise.all([
        almacen.mailsYaProcesados(usuarioId, mailIds),
        resumenes.mailsInsertados(usuarioId, mailIds),
      ]);
      return new Set([...procesados, ...insertados]);
    },
  };
}
