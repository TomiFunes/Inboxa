import type { TokenUsage } from "@/lib/ai/claude-classifier";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import type { Metrics, CaseResult } from "./metrics";

/** "2/3 (67%)"; with denominator 0, "0/0 (no data)". */
function ratio(part: number, total: number): string {
  if (total === 0) return `${part}/0 (no data)`;
  return `${part}/${total} (${Math.round((part / total) * 100)}%)`;
}

function describeCase(r: CaseResult): string {
  const got = r.got
    ? `${r.got.folder ?? "no folder"}, confidence ${r.got.confidence}`
    : "failed";
  return `  - ${r.evalCase.id} · ${r.evalCase.from} · "${r.evalCase.subject}" → ${got}`;
}

/** Console report. The author reads it. */
export function formatReport(
  m: Metrics,
  tokenUsage: TokenUsage,
  { model, cost, unlabeled }: { model: string; cost: number | null; unlabeled: number },
): string {
  const lines = [
    `Classifier evaluation: model ${model}`,
    "",
    `Wrongly moved: ${m.wronglyMoved.length}   (should have stayed in the inbox and left; goal: 0)`,
    ...m.wronglyMoved.map(describeCase),
    `Precision of what would be moved: ${ratio(m.hitsWithHighConfidence, m.withHighConfidence)}`,
    `Hits: ${ratio(m.hits, m.total)}`,
    `Uncertain (stay in the inbox): ${ratio(m.uncertain, m.total)}`,
    "",
    "By expected folder:",
    ...DEFAULT_FOLDERS.filter((c) => m.byFolder[c.key]).map((c) => {
      const { hits, total } = m.byFolder[c.key]!;
      return `  ${c.key.padEnd(16)} ${ratio(hits, total)}`;
    }),
    "",
    `Tokens: ${tokenUsage.input} input, ${tokenUsage.cacheRead} cache read, ${tokenUsage.cacheWrite} cache write, ${tokenUsage.output} output`,
    cost === null
      ? "Cost: no prices (pass --input-price, --cache-read-price and --output-price, in USD per million tokens)"
      : `Cost: $${cost.toFixed(2)}`,
  ];
  if (m.failed > 0) {
    lines.push(`Warning: ${m.failed} emails failed in the API and do not count in the metrics.`);
  }
  if (unlabeled > 0) {
    lines.push(`Warning: ${unlabeled} emails were left unlabeled and skipped.`);
  }
  return lines.join("\n");
}
