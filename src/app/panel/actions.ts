"use server";

import { refresh } from "next/cache";
import { verificarSesion } from "@/lib/auth/session";
import { ErrorDeConexionCorreo } from "@/lib/mail/types";
import { ErrorDeConfiguracionIA } from "@/lib/ai/classifier";
import { IDIOMA_POR_DEFECTO, idiomaValido } from "@/lib/i18n/languages";
import { obtenerIdioma } from "@/lib/i18n/server";
import { textosDe } from "@/lib/i18n/texts";
import { procesarBandejaDe } from "@/lib/processing/create";
import { mensajeDeResultado } from "@/lib/processing/result-message";

export type EstadoProcesamiento =
  | { estado: "ok"; mensaje: string }
  | { estado: "reconectar" }
  | { estado: "error"; mensaje: string };

/** Botón "Procesar ahora": clasifica y ordena la bandeja del usuario. */
export async function procesarAhora(): Promise<EstadoProcesamiento> {
  const { user } = await verificarSesion();
  // Dos idiomas distintos, a propósito: las etiquetas de Gmail siguen al
  // PERFIL (las ve también cuando Inboxa corre sin él), y el mensaje de
  // respuesta sigue a la INTERFAZ que está mirando ahora.
  const idiomaDelPerfil = idiomaValido(user.idioma) ?? IDIOMA_POR_DEFECTO;
  const idiomaDeLaInterfaz = await obtenerIdioma();
  const textos = textosDe(idiomaDeLaInterfaz).procesar;

  try {
    const corrida = await procesarBandejaDe(
      { id: user.id, zonaHoraria: user.zonaHoraria },
      idiomaDelPerfil,
    );
    if (!corrida) return { estado: "reconectar" };
    // Vuelve a renderizar el panel: la lista no debe mostrar lo que se movió,
    // y el resumen nuevo tiene que aparecer.
    refresh();
    const mensaje = mensajeDeResultado(corrida.procesamiento, idiomaDeLaInterfaz);
    // Si solo falló el resumen, la bandeja quedó ordenada: es un aviso, no un error.
    return {
      estado: "ok",
      mensaje:
        corrida.resumen === "fallo"
          ? `${mensaje}. ${textosDe(idiomaDeLaInterfaz).resumen.noSePudoEntregar}`
          : mensaje,
    };
  } catch (error) {
    if (error instanceof ErrorDeConexionCorreo) return { estado: "reconectar" };
    // El detalle (qué variable falta, qué respondió la API) va solo al log del
    // servidor: al usuario le sirve saber qué pasó, no el mensaje interno.
    console.error("[procesamiento] no se pudo procesar la bandeja", error);
    if (error instanceof ErrorDeConfiguracionIA) {
      return { estado: "error", mensaje: textos.errorConfiguracion };
    }
    return { estado: "error", mensaje: textos.errorGenerico };
  }
}
