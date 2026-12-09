// Classifies the labeled emails with a real model and reports how it did.
// SPENDS MONEY (cents per run). Usage:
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

const EVAL_FILE_PATH = "evals/classification/mails.local.json";
const RESULTS_DIR = "evals/classification/results";

async function main() {
  const args = readCliArgs(process.argv.slice(2));
  if (typeof args.model !== "string") {
    console.error(
      "Usage: npm run eval:classification -- --model <id> [--input-price N --cache-read-price N --output-price N] [--language es]",
    );
    process.exit(1);
  }
  const model = args.model;
  const language = parseLanguage(args.language ?? "es") ?? "es";
  // Before spending: if a price is wrong, stop now instead of showing "$NaN" at the end.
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
      console.error(`${EVAL_FILE_PATH} does not exist. Run npm run eval:export first.`);
      process.exit(1);
    }
    throw error;
  }
  const { cases, unlabeled } = loaded;
  if (cases.length === 0) {
    console.error("No labeled emails: fill in expectedFolder in the file.");
    process.exit(1);
  }

  // The classifier's cache log would hide the report.
  console.info = () => {};
  const classifier = new ClaudeClassifier({ model });
  const folders = DEFAULT_FOLDERS.map(({ key, description }) => ({ key, description }));
  const classify = (evalCase: LabeledCase) =>
    classifier.classify(
      { from: evalCase.from, subject: evalCase.subject, date: new Date(evalCase.date), body: evalCase.body },
      folders,
      language,
    );

  console.log(`Classifying ${cases.length} emails with ${model}…`);
  const results = await evaluateCases(cases, async (evalCase) => {
    try {
      return await classify(evalCase);
    } catch (error) {
      console.error(`Failed ${evalCase.id}:`, error instanceof Error ? error.message : error);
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
  console.log(`\nDetails (with each error) in ${outputPath}`);
  // If none could be classified, it is not a result: make the command fail.
  if (metrics.total === 0) process.exit(1);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    const known = error instanceof CliArgsError || error instanceof EvaluationAbortedError;
    console.error(known ? error.message : error);
    process.exit(1);
  });
