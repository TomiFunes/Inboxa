// Downloads your emails, already prepared the way the AI sees them, to a local
// JSON file to label them by hand. Usage:
//   npm run eval:export -- --email you@gmail.com [--count 50] [--days 30] [--replace]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getMailConnector } from "@/lib/mail/connector";
import { getDb } from "@/lib/db";
import { buildEvalFile, selectForEvaluation } from "@/lib/evaluation/eval-file";
import { CliArgsError, readCliArgs, positiveNumber } from "@/lib/evaluation/cli-args";
import { PrismaSummaryStore } from "@/lib/summary/prisma-store";

const EVAL_FILE_PATH = "evals/classification/mails.local.json";

async function main() {
  const args = readCliArgs(process.argv.slice(2));
  if (typeof args.email !== "string") {
    console.error(
      "Usage: npm run eval:export -- --email you@gmail.com [--count 50] [--days 30] [--replace]",
    );
    process.exit(1);
  }
  const count = positiveNumber(args, "count", 50);
  const days = positiveNumber(args, "days", 30);

  // Before reading Gmail: don't overwrite a file that may already be labeled.
  if (existsSync(EVAL_FILE_PATH) && args.replace !== true) {
    console.error(
      `${EVAL_FILE_PATH} already exists (it may have your labels). To generate it again, add --replace.`,
    );
    process.exit(1);
  }

  const user = await getDb().user.findUnique({ where: { email: args.email } });
  if (!user) {
    console.error(`There is no user with the email ${args.email}. Sign in to Inboxa once.`);
    process.exit(1);
  }
  const connector = await getMailConnector(user.id);
  if (!connector) {
    console.error("That user has not connected Gmail: connect it from the Inboxa panel.");
    process.exit(1);
  }

  const since = new Date(Date.now() - days * 24 * 3_600_000);
  // More than needed: summaries and older messages of each thread are dropped afterwards.
  const mails = await connector.listMailsSince(since, {
    includeArchived: true,
    limit: count * 4,
  });
  const summaries = await new PrismaSummaryStore().insertedMails(
    user.id,
    mails.map((m) => m.id),
  );
  const evalFile = buildEvalFile(selectForEvaluation(mails, summaries, count));

  mkdirSync(dirname(EVAL_FILE_PATH), { recursive: true });
  writeFileSync(EVAL_FILE_PATH, `${JSON.stringify(evalFile, null, 2)}\n`);
  console.log(`Exported ${evalFile.mails.length} emails to ${EVAL_FILE_PATH}.`);
  console.log(
    'Next step: fill in "expectedFolder" in each email with one of the keys in "folders" (or leave null to skip it).',
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof CliArgsError ? error.message : error);
    process.exit(1);
  });
