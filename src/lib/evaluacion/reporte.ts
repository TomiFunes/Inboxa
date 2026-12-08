import type { ConsumoTokens } from "@/lib/ia/clasificador-claude";
import { CARPETAS_POR_DEFECTO } from "@/lib/procesamiento/carpetas";
import type { Metricas, ResultadoCaso } from "./metricas";

/** "2/3 (67%)"; con denominador 0, "0/0 (sin datos)". */
function proporcion(parte: number, total: number): string {
  if (total === 0) return `${parte}/0 (sin datos)`;
  return `${parte}/${total} (${Math.round((parte / total) * 100)}%)`;
}

function describir(r: ResultadoCaso): string {
  const obtenido = r.obtenido
    ? `${r.obtenido.carpeta ?? "sin carpeta"}, confianza ${r.obtenido.confianza}`
    : "falló";
  return `  - ${r.caso.id} · ${r.caso.de} · "${r.caso.asunto}" → ${obtenido}`;
}

/** Reporte para la consola. Lo lee el autor, por eso va en español. */
export function formatearReporte(
  m: Metricas,
  consumo: ConsumoTokens,
  { modelo, costo, sinEtiqueta }: { modelo: string; costo: number | null; sinEtiqueta: number },
): string {
  const lineas = [
    `Evaluación del clasificador: modelo ${modelo}`,
    "",
    `Movidos por error: ${m.movidosPorError.length}   (debían quedar en la bandeja y salieron; objetivo: 0)`,
    ...m.movidosPorError.map(describir),
    `Precisión de lo que se movería: ${proporcion(m.aciertosConConfianzaAlta, m.conConfianzaAlta)}`,
    `Aciertos: ${proporcion(m.aciertos, m.total)}`,
    `Dudosos (quedan en la bandeja): ${proporcion(m.dudosos, m.total)}`,
    "",
    "Por carpeta esperada:",
    ...CARPETAS_POR_DEFECTO.filter((c) => m.porCarpeta[c.clave]).map((c) => {
      const { aciertos, total } = m.porCarpeta[c.clave]!;
      return `  ${c.clave.padEnd(16)} ${proporcion(aciertos, total)}`;
    }),
    "",
    `Tokens: ${consumo.entrada} entrada, ${consumo.cacheLeida} caché leída, ${consumo.cacheEscrita} caché escrita, ${consumo.salida} salida`,
    costo === null
      ? "Costo: sin precios (pasá --precio-entrada, --precio-cache-leida y --precio-salida, en USD por millón de tokens)"
      : `Costo: $${costo.toFixed(2)}`,
  ];
  if (m.fallidos > 0) {
    lineas.push(`Atención: ${m.fallidos} mails fallaron en la API y no cuentan en las métricas.`);
  }
  if (sinEtiqueta > 0) {
    lineas.push(`Atención: ${sinEtiqueta} mails quedaron sin etiquetar y se saltearon.`);
  }
  return lineas.join("\n");
}
