import type { Classification } from "@/lib/ai/classifier";
import type { TokenUsage } from "@/lib/ai/claude-classifier";
import { DEFAULT_FOLDERS, type FolderKey } from "@/lib/processing/folders";
import type { LabeledCase } from "./eval-file";

export type CaseResult = {
  evalCase: LabeledCase;
  /** null = la llamada a la API falló (no es un error del modelo). */
  got: Classification | null;
};

export type Metrics = {
  /** Casos que el modelo llegó a clasificar (sin los fallidos). */
  total: number;
  failed: number;
  hits: number;
  byFolder: Partial<Record<FolderKey, { total: number; hits: number }>>;
  /** Confianza distinta de "high": en el producto quedan en la bandeja. */
  uncertain: number;
  /**
   * Debían quedar en la bandeja (action_required, personal) y la IA los habría
   * sacado: el peor error, porque esconde un mail importante.
   */
  wronglyMoved: CaseResult[];
  /** Lo que el producto sacaría de la bandeja: confianza alta en una carpeta que no se queda en ella. */
  withHighConfidence: number;
  hitsWithHighConfidence: number;
  /** Carpeta distinta de la esperada, para revisar uno por uno. */
  errors: CaseResult[];
};

export function computeMetrics(results: CaseResult[]): Metrics {
  const m: Metrics = {
    total: 0,
    failed: 0,
    hits: 0,
    byFolder: {},
    uncertain: 0,
    wronglyMoved: [],
    withHighConfidence: 0,
    hitsWithHighConfidence: 0,
    errors: [],
  };
  for (const r of results) {
    if (r.got === null) {
      m.failed++;
      continue;
    }
    const expected = r.evalCase.expectedFolder;
    const hit = r.got.folder === expected;
    const isHigh = r.got.confidence === "high";
    const leavesInbox = isHigh && folderMoves(r.got.folder);
    const folderStats = (m.byFolder[expected] ??= { total: 0, hits: 0 });

    m.total++;
    folderStats.total++;
    if (hit) {
      m.hits++;
      folderStats.hits++;
    } else {
      m.errors.push(r);
    }
    if (!isHigh) m.uncertain++;
    if (leavesInbox) {
      m.withHighConfidence++;
      if (hit) m.hitsWithHighConfidence++;
    }
    if (!folderMoves(expected) && !hit && leavesInbox) m.wronglyMoved.push(r);
  }
  return m;
}

/**
 * La misma regla que el producto (decidirAccion): solo sale de la bandeja lo
 * que tiene carpeta y esa carpeta no se queda en la bandeja.
 */
function folderMoves(folder: string | null): boolean {
  const definition = DEFAULT_FOLDERS.find((c) => c.key === folder);
  return definition !== undefined && !definition.staysInInbox;
}

/**
 * Escribir en la caché de 5 minutos (la que usa el clasificador) cuesta 1,25×
 * la entrada en todos los modelos. Leerla tiene un precio propio por modelo:
 * por eso llega como argumento.
 */
const CACHE_WRITE = 1.25;

/** Costo en USD; los precios son por millón de tokens. */
export function costInDollars(
  tokenUsage: TokenUsage,
  prices: { input: number; cacheRead: number; output: number },
): number {
  return (
    (tokenUsage.input * prices.input +
      tokenUsage.cacheRead * prices.cacheRead +
      tokenUsage.cacheWrite * CACHE_WRITE * prices.input +
      tokenUsage.output * prices.output) /
    1_000_000
  );
}
