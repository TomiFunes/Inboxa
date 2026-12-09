// Clasifica los mails etiquetados con un modelo real y reporta cómo le fue.
// GASTA PLATA (centavos por corrida). Uso:
//   npm run eval:classification -- --model <id> [--input-price N --cache-read-price N --output-price N] [--language es]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readEvalFile, EvalFileError, type LabeledCase } from "@/lib/evaluation/eval-file";
import { CliArgsError, readCliArgs, readPrices } from "@/lib/evaluation/cli-args";
import { EvaluationAbortedError, evaluateCases } from "@/lib/evaluation/evaluate";
import { computeMetrics, costInDollars } from "@/lib/evaluation/metrics";
import { formatReport } from "@/lib/evaluation/report";
import { ClaudeClassifier } from "@/lib/ai/claude-classifier";
import { parseLanguage } from "@/lib/i18n/languages";
import { DEFAULT_FOLDERS } from "@/lib/processing/folders";

const EVAL_FILE_PATH = "evals/clasificacion/mails.local.json";
const RESULTS_DIR = "evals/clasificacion/resultados";

async function main() {
  const args = readCliArgs(process.argv.slice(2));
  if (typeof args.model !== "string") {
    console.error(
      "Uso: npm run eval:classification -- --model <id> [--input-price N --cache-read-price N --output-price N] [--language es]",
    );
    process.exit(1);
  }
  const model = args.model;
  const language = parseLanguage(args.language ?? "es") ?? "es";
  // Antes de gastar: si un precio está mal, que corte ahora y no muestre "$NaN" al final.
  const prices = readPrices(args);

  let loaded;
  try {
    loaded = readEvalFile(readFileSync(EVAL_FILE_PATH, "utf8"));
  } catch (error) {
    if (error instanceof EvalFileError) {
      console.error(error.message);
      process.exit(1);
    }
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      console.error(`No existe ${EVAL_FILE_PATH}. Primero corré npm run eval:export.`);
      process.exit(1);
    }
    throw error;
  }
  const { cases, unlabeled } = loaded;
  if (cases.length === 0) {
    console.error("No hay mails etiquetados: completá carpetaEsperada en el archivo.");
    process.exit(1);
  }

  // El log de caché del clasificador taparía el reporte.
  console.info = () => {};
  const classifier = new ClaudeClassifier({ model });
  const folders = DEFAULT_FOLDERS.map(({ key, description }) => ({ key, description }));
  const classify = (evalCase: LabeledCase) =>
    classifier.classify(
      { from: evalCase.from, subject: evalCase.subject, date: new Date(evalCase.date), body: evalCase.body },
      folders,
      language,
    );

  console.log(`Clasificando ${cases.length} mails con ${model}…`);
  const results = await evaluateCases(cases, async (evalCase) => {
    try {
      return await classify(evalCase);
    } catch (error) {
      console.error(`Falló ${evalCase.id}:`, error instanceof Error ? error.message : error);
      throw error;
    }
  });

  const metrics = computeMetrics(results);
  const tokenUsage = classifier.tokenUsage;
  const cost = prices ? costInDollars(tokenUsage, prices) : null;
  console.log("");
  console.log(formatReport(metrics, tokenUsage, { model, cost, unlabeled }));

  mkdirSync(RESULTS_DIR, { recursive: true });
  const date = new Date().toISOString().replace(/:/g, "-");
  const outputPath = `${RESULTS_DIR}/${model}-${date}.local.json`;
  writeFileSync(outputPath, `${JSON.stringify({ model, metrics, tokenUsage, cost }, null, 2)}\n`);
  console.log(`\nDetalle (con los errores uno por uno) en ${outputPath}`);
  // Si no se pudo clasificar ninguno, no es un resultado: que el comando falle.
  if (metrics.total === 0) process.exit(1);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const known = error instanceof CliArgsError || error instanceof EvaluationAbortedError;
    console.error(known ? error.message : error);
    process.exit(1);
  });
