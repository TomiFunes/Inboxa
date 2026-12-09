import type { Classification } from "@/lib/ai/classifier";
import { inParallel } from "@/lib/processing/in-parallel";
import type { LabeledCase } from "./eval-file";
import type { CaseResult } from "./metrics";

/** Cuántos mails se clasifican a la vez después del primero (como el producto). */
const CONCURRENCY = 5;

/** Falló el primer mail: casi seguro es el modelo o la clave, no ese mail. */
export class EvaluationAbortedError extends Error {
  constructor(cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(
      `Falló el primer mail, así que corté la evaluación (revisá --model y ANTHROPIC_API_KEY): ${detail}`,
      { cause: cause },
    );
    this.name = "EvaluationAbortedError";
  }
}

/**
 * Clasifica los casos como el producto: el primero solo (escribe el caché) y
 * el resto de a 5. Si el primero falla, corta: si no, una clave o un modelo
 * mal puesto daría un reporte vacío que parece un éxito. Después, un mail que
 * falla queda con `obtenido: null` y la evaluación sigue.
 */
export async function evaluateCases(
  cases: LabeledCase[],
  classify: (evalCase: LabeledCase) => Promise<Classification>,
): Promise<CaseResult[]> {
  if (cases.length === 0) return [];
  const [first, ...rest] = cases;
  let firstResult: Classification;
  try {
    firstResult = await classify(first);
  } catch (error) {
    throw new EvaluationAbortedError(error);
  }
  const others = await inParallel(rest, CONCURRENCY, classify);
  return [
    { evalCase: first, got: firstResult },
    ...others.map((s, i) => ({
      evalCase: rest[i],
      got: s.status === "fulfilled" ? s.value : null,
    })),
  ];
}
