import type { Clasificacion } from "@/lib/ia/clasificador";
import { enParalelo } from "@/lib/procesamiento/en-paralelo";
import type { CasoEtiquetado } from "./archivo";
import type { ResultadoCaso } from "./metricas";

/** Cuántos mails se clasifican a la vez después del primero (como el producto). */
const EN_PARALELO = 5;

/** Falló el primer mail: casi seguro es el modelo o la clave, no ese mail. */
export class ErrorEvaluacionCortada extends Error {
  constructor(causa: unknown) {
    const detalle = causa instanceof Error ? causa.message : String(causa);
    super(
      `Falló el primer mail, así que corté la evaluación (revisá --modelo y ANTHROPIC_API_KEY): ${detalle}`,
      { cause: causa },
    );
    this.name = "ErrorEvaluacionCortada";
  }
}

/**
 * Clasifica los casos como el producto: el primero solo (escribe el caché) y
 * el resto de a 5. Si el primero falla, corta: si no, una clave o un modelo
 * mal puesto daría un reporte vacío que parece un éxito. Después, un mail que
 * falla queda con `obtenido: null` y la evaluación sigue.
 */
export async function evaluarCasos(
  casos: CasoEtiquetado[],
  clasificar: (caso: CasoEtiquetado) => Promise<Clasificacion>,
): Promise<ResultadoCaso[]> {
  if (casos.length === 0) return [];
  const [primero, ...resto] = casos;
  let resultadoPrimero: Clasificacion;
  try {
    resultadoPrimero = await clasificar(primero);
  } catch (error) {
    throw new ErrorEvaluacionCortada(error);
  }
  const demas = await enParalelo(resto, EN_PARALELO, clasificar);
  return [
    { caso: primero, obtenido: resultadoPrimero },
    ...demas.map((s, i) => ({
      caso: resto[i],
      obtenido: s.status === "fulfilled" ? s.value : null,
    })),
  ];
}
