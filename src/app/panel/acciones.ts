"use server";

import { refresh } from "next/cache";
import { verificarSesion } from "@/lib/auth/sesion";
import { ErrorDeConexionCorreo } from "@/lib/correo/tipos";
import { ErrorDeConfiguracionIA } from "@/lib/ia/clasificador";
import { IDIOMA_POR_DEFECTO, idiomaValido } from "@/lib/idioma/idiomas";
import { obtenerIdioma } from "@/lib/idioma/servidor";
import { textosDe } from "@/lib/idioma/textos";
import { procesarBandejaDe } from "@/lib/procesamiento/crear";
import { mensajeDeResultado } from "@/lib/procesamiento/mensaje-resultado";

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
