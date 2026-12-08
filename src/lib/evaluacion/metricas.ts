import type { Clasificacion } from "@/lib/ia/clasificador";
import type { ConsumoTokens } from "@/lib/ia/clasificador-claude";
import type { ClaveCarpeta } from "@/lib/procesamiento/carpetas";
import type { CasoEtiquetado } from "./archivo";

export type ResultadoCaso = {
  caso: CasoEtiquetado;
  /** null = la llamada a la API falló (no es un error del modelo). */
  obtenido: Clasificacion | null;
};

export type Metricas = {
  /** Casos que el modelo llegó a clasificar (sin los fallidos). */
  total: number;
  fallidos: number;
  aciertos: number;
  porCarpeta: Partial<Record<ClaveCarpeta, { total: number; aciertos: number }>>;
  /** Confianza distinta de "alta": en el producto quedan en la bandeja. */
  dudosos: number;
  /** Pedían acción y la IA los mandó a otra carpeta con confianza alta: el peor error. */
  movidosPorError: ResultadoCaso[];
  /** Con confianza alta: lo que el producto sacaría de la bandeja (salvo requiere_accion). */
  conConfianzaAlta: number;
  aciertosConConfianzaAlta: number;
  /** Carpeta distinta de la esperada, para revisar uno por uno. */
  errores: ResultadoCaso[];
};

export function calcularMetricas(resultados: ResultadoCaso[]): Metricas {
  const m: Metricas = {
    total: 0,
    fallidos: 0,
    aciertos: 0,
    porCarpeta: {},
    dudosos: 0,
    movidosPorError: [],
    conConfianzaAlta: 0,
    aciertosConConfianzaAlta: 0,
    errores: [],
  };
  for (const r of resultados) {
    if (r.obtenido === null) {
      m.fallidos++;
      continue;
    }
    const esperada = r.caso.carpetaEsperada;
    const acierto = r.obtenido.carpeta === esperada;
    const alta = r.obtenido.confianza === "alta";
    const deLaCarpeta = (m.porCarpeta[esperada] ??= { total: 0, aciertos: 0 });

    m.total++;
    deLaCarpeta.total++;
    if (acierto) {
      m.aciertos++;
      deLaCarpeta.aciertos++;
    } else {
      m.errores.push(r);
    }
    if (alta) {
      m.conConfianzaAlta++;
      if (acierto) m.aciertosConConfianzaAlta++;
    } else {
      m.dudosos++;
    }
    if (esperada === "requiere_accion" && !acierto && alta) m.movidosPorError.push(r);
  }
  return m;
}

/** Multiplicadores de la API de Claude sobre el precio de entrada. */
const CACHE_LEIDA = 0.1;
const CACHE_ESCRITA = 1.25;

/** Costo en USD; los precios son por millón de tokens. */
export function costoEnDolares(
  consumo: ConsumoTokens,
  precios: { entrada: number; salida: number },
): number {
  return (
    (consumo.entrada * precios.entrada +
      consumo.cacheLeida * CACHE_LEIDA * precios.entrada +
      consumo.cacheEscrita * CACHE_ESCRITA * precios.entrada +
      consumo.salida * precios.salida) /
    1_000_000
  );
}
