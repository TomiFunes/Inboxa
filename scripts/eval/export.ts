// Baja tus mails, ya preparados como los ve la IA, a un JSON local para
// etiquetarlos a mano. Uso:
//   npm run eval:export -- --email tu@gmail.com [--count 50] [--days 30] [--replace]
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
      "Uso: npm run eval:export -- --email tu@gmail.com [--count 50] [--days 30] [--replace]",
    );
    process.exit(1);
  }
  const count = positiveNumber(args, "count", 50);
  const days = positiveNumber(args, "days", 30);

  // Antes de leer Gmail: no pisar un archivo que ya puede estar etiquetado.
  if (existsSync(EVAL_FILE_PATH) && args.replace !== true) {
    console.error(
      `Ya existe ${EVAL_FILE_PATH} (puede tener tu etiquetado). Para generarlo de nuevo, agregá --replace.`,
    );
    process.exit(1);
  }

  const user = await getDb().user.findUnique({ where: { email: args.email } });
  if (!user) {
    console.error(`No hay ningún usuario con el email ${args.email}. Entrá una vez a Inboxa.`);
    process.exit(1);
  }
  const connector = await getMailConnector(user.id);
  if (!connector) {
    console.error("Ese usuario no conectó Gmail: conectalo desde el panel de Inboxa.");
    process.exit(1);
  }

  const since = new Date(Date.now() - days * 24 * 3_600_000);
  // De más: después se descartan los resúmenes y los mensajes viejos de cada hilo.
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
  console.log(`Exporté ${evalFile.mails.length} mails a ${EVAL_FILE_PATH}.`);
  console.log(
    'Siguiente paso: completá "carpetaEsperada" en cada mail con una de las claves de "carpetas" (o dejá null para saltearlo).',
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof CliArgsError ? error.message : error);
    process.exit(1);
  });
