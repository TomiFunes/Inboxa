import type { Clasificacion } from "@/lib/ia/clasificador";
import type { ConsumoTokens } from "@/lib/ia/clasificador-claude";
import { CARPETAS_POR_DEFECTO, type ClaveCarpeta } from "@/lib/procesamiento/carpetas";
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
  /**
   * Debían quedar en la bandeja (requiere_accion, personal) y la IA los habría
   * sacado: el peor error, porque esconde un mail importante.
   */
  movidosPorError: ResultadoCaso[];
  /** Lo que el producto sacaría de la bandeja: confianza alta en una carpeta que no se queda en ella. */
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
    const saleDeLaBandeja = alta && seMueve(r.obtenido.carpeta);
    const deLaCarpeta = (m.porCarpeta[esperada] ??= { total: 0, aciertos: 0 });

    m.total++;
    deLaCarpeta.total++;
    if (acierto) {
      m.aciertos++;
      deLaCarpeta.aciertos++;
    } else {
      m.errores.push(r);
    }
    if (!alta) m.dudosos++;
    if (saleDeLaBandeja) {
      m.conConfianzaAlta++;
      if (acierto) m.aciertosConConfianzaAlta++;
    }
    if (!seMueve(esperada) && !acierto && saleDeLaBandeja) m.movidosPorError.push(r);
  }
  return m;
}

/**
 * La misma regla que el producto (decidirAccion): solo sale de la bandeja lo
 * que tiene carpeta y esa carpeta no se queda en la bandeja.
 */
function seMueve(carpeta: string | null): boolean {
  const definicion = CARPETAS_POR_DEFECTO.find((c) => c.clave === carpeta);
  return definicion !== undefined && !definicion.quedaEnBandeja;
}

/**
 * Escribir en la caché de 5 minutos (la que usa el clasificador) cuesta 1,25×
 * la entrada en todos los modelos. Leerla tiene un precio propio por modelo:
 * por eso llega como argumento.
 */
const CACHE_ESCRITA = 1.25;

/** Costo en USD; los precios son por millón de tokens. */
export function costoEnDolares(
  consumo: ConsumoTokens,
  precios: { entrada: number; cacheLeida: number; salida: number },
): number {
  return (
    (consumo.entrada * precios.entrada +
      consumo.cacheLeida * precios.cacheLeida +
      consumo.cacheEscrita * CACHE_ESCRITA * precios.entrada +
      consumo.salida * precios.salida) /
    1_000_000
  );
}
