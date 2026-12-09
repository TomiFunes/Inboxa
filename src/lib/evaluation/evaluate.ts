import type { Classification } from "@/lib/ai/classifier";
import { inParallel } from "@/lib/processing/in-parallel";
import type { LabeledCase } from "./eval-file";
import type { CaseResult } from "./metrics";

/** How many emails are classified at once after the first one (like the product). */
const CONCURRENCY = 5;

/** The first email failed: almost certainly the model or the key, not that email. */
export class EvaluationAbortedError extends Error {
  constructor(cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(
      `The first email failed, so the evaluation stopped (check --model and ANTHROPIC_API_KEY): ${detail}`,
      { cause: cause },
    );
    this.name = "EvaluationAbortedError";
  }
}

/**
 * Classifies the cases like the product: the first one alone (it writes the cache) and
 * the rest 5 at a time. If the first one fails, it stops: otherwise a wrong key or
 * model would give an empty report that looks like a success. After that, an email
 * that fails ends up with `got: null` and the evaluation goes on.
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
