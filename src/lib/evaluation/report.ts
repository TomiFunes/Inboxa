import type { TokenUsage } from "@/lib/ai/claude-classifier";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";
import type { Metrics, CaseResult } from "./metrics";

/** "2/3 (67%)"; con denominador 0, "0/0 (sin datos)". */
function ratio(part: number, total: number): string {
  if (total === 0) return `${part}/0 (sin datos)`;
  return `${part}/${total} (${Math.round((part / total) * 100)}%)`;
}

function describeCase(r: CaseResult): string {
  const got = r.got
    ? `${r.got.folder ?? "sin carpeta"}, confianza ${r.got.confidence}`
    : "falló";
  return `  - ${r.evalCase.id} · ${r.evalCase.from} · "${r.evalCase.subject}" → ${got}`;
}

/** Reporte para la consola. Lo lee el autor, por eso va en español. */
export function formatReport(
  m: Metrics,
  tokenUsage: TokenUsage,
  { model, cost, unlabeled }: { model: string; cost: number | null; unlabeled: number },
): string {
  const lines = [
    `Evaluación del clasificador: modelo ${model}`,
    "",
    `Movidos por error: ${m.wronglyMoved.length}   (debían quedar en la bandeja y salieron; objetivo: 0)`,
    ...m.wronglyMoved.map(describeCase),
    `Precisión de lo que se movería: ${ratio(m.hitsWithHighConfidence, m.withHighConfidence)}`,
    `Aciertos: ${ratio(m.hits, m.total)}`,
    `Dudosos (quedan en la bandeja): ${ratio(m.uncertain, m.total)}`,
    "",
    "Por carpeta esperada:",
    ...DEFAULT_FOLDERS.filter((c) => m.byFolder[c.key]).map((c) => {
      const { hits, total } = m.byFolder[c.key]!;
      return `  ${c.key.padEnd(16)} ${ratio(hits, total)}`;
    }),
    "",
    `Tokens: ${tokenUsage.input} entrada, ${tokenUsage.cacheRead} caché leída, ${tokenUsage.cacheWrite} caché escrita, ${tokenUsage.output} salida`,
    cost === null
      ? "Costo: sin precios (pasá --input-price, --cache-read-price y --output-price, en USD por millón de tokens)"
      : `Costo: $${cost.toFixed(2)}`,
  ];
  if (m.failed > 0) {
    lines.push(`Atención: ${m.failed} mails fallaron en la API y no cuentan en las métricas.`);
  }
  if (unlabeled > 0) {
    lines.push(`Atención: ${unlabeled} mails quedaron sin etiquetar y se saltearon.`);
  }
  return lines.join("\n");
}
