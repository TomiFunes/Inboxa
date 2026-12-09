import type { Idioma } from "@/lib/i18n/languages";
import { textosDe } from "@/lib/i18n/texts";
import { CARPETAS_POR_DEFECTO, nombreDeCarpeta } from "./folders";
import type { ResultadoProcesamiento } from "./process-inbox";

/**
 * Resumen de una corrida para mostrar en el panel, por ejemplo
 * "Sorted 3 emails: 1 Admin, 2 Newsletters & promotions".
 */
export function mensajeDeResultado(r: ResultadoProcesamiento, idioma: Idioma): string {
  const t = textosDe(idioma).procesar;
  if (r.procesados === 0 && r.fallidos === 0) return t.sinNovedades;
  if (r.procesados === 0) return t.fallidos(r.fallidos);

  const partes = CARPETAS_POR_DEFECTO.filter(({ clave }) => r.porCarpeta[clave]).map(
    ({ clave }) => `${r.porCarpeta[clave]} ${nombreDeCarpeta(clave, idioma)}`,
  );
  if (r.dudosos > 0) partes.push(t.dudosos(r.dudosos));

  const mensaje = `${t.ordene(r.procesados)}: ${partes.join(", ")}`;
  return r.fallidos > 0 ? `${mensaje}. ${t.fallidos(r.fallidos)}` : mensaje;
}
