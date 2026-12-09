/**
 * Reads command-line arguments like `--key value` and `--flag`.
 * Enough for the evaluation scripts without adding a dependency.
 */
export function readCliArgs(argv: string[]): Record<string, string | true> {
  const parsedArgs: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const current = argv[i];
    if (!current.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      parsedArgs[current.slice(2)] = next;
      i++;
    } else {
      parsedArgs[current.slice(2)] = true;
    }
  }
  return parsedArgs;
}

/** An argument with a value that does not work: the message says which and why. */
export class CliArgsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliArgsError";
  }
}

/** `--name` as a number greater than 0, or `fallback` if it was not passed. */
export function positiveNumber(
  args: Record<string, string | true>,
  name: string,
  fallback: number,
): number {
  const value = args[name];
  if (value === undefined) return fallback;
  const parsedNumber = typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(parsedNumber) || parsedNumber <= 0) {
    throw new CliArgsError(`--${name} must be a number greater than 0 (got "${value}").`);
  }
  return parsedNumber;
}

const PRICES = ["input-price", "cache-read-price", "output-price"] as const;

/**
 * Prices in USD per million tokens: all three or none. Cache reads go
 * separately because their price depends on the model (it is not a fixed multiple of
 * the input). They are validated before calling the API, so no money is spent
 * only to show "$NaN" afterwards.
 */
export function readPrices(
  args: Record<string, string | true>,
): { input: number; cacheRead: number; output: number } | null {
  const given = PRICES.filter((p) => args[p] !== undefined);
  if (given.length === 0) return null;
  if (given.length < PRICES.length) {
    throw new CliArgsError(
      `Pass all three prices (${PRICES.map((p) => `--${p}`).join(", ")}) or none.`,
    );
  }
  return {
    input: positiveNumber(args, "input-price", 0),
    cacheRead: positiveNumber(args, "cache-read-price", 0),
    output: positiveNumber(args, "output-price", 0),
  };
}
