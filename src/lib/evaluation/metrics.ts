import type { Classification } from "@/lib/ai/classifier";
import type { TokenUsage } from "@/lib/ai/claude-classifier";
import { DEFAULT_FOLDERS, type FolderKey } from "@/lib/processing/folders";
import type { LabeledCase } from "./eval-file";

export type CaseResult = {
  evalCase: LabeledCase;
  /** null = the API call failed (it is not a model error). */
  got: Classification | null;
};

export type Metrics = {
  /** Cases the model managed to classify (failed ones excluded). */
  total: number;
  failed: number;
  hits: number;
  byFolder: Partial<Record<FolderKey, { total: number; hits: number }>>;
  /** Confidence other than "high": in the product they stay in the inbox. */
  uncertain: number;
  /**
   * They had to stay in the inbox (action_required, personal) and the AI would have
   * taken them out: the worst error, because it hides an important email.
   */
  wronglyMoved: CaseResult[];
  /** What the product would take out of the inbox: high confidence in a folder that does not stay in it. */
  withHighConfidence: number;
  hitsWithHighConfidence: number;
  /** Folder other than the expected one, to review one by one. */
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
 * The same rule as the product (decideAction): only what has a folder, and a
 * folder that does not stay in the inbox, leaves the inbox.
 */
function folderMoves(folder: string | null): boolean {
  const definition = DEFAULT_FOLDERS.find((c) => c.key === folder);
  return definition !== undefined && !definition.staysInInbox;
}

/**
 * Writing to the 5-minute cache (the one the classifier uses) costs 1.25×
 * the input on every model. Reading it has its own price per model:
 * that is why it comes as an argument.
 */
const CACHE_WRITE = 1.25;

/** Cost in USD; prices are per million tokens. */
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
