/**
 * Lee argumentos de consola del estilo `--clave valor` y `--flag`.
 * Alcanza para los scripts de evaluación sin sumar una dependencia.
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

/** Un argumento con un valor que no sirve: el mensaje dice cuál y por qué. */
export class CliArgsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliArgsError";
  }
}

/** `--nombre` como número mayor que 0, o `porDefecto` si no se pasó. */
export function positiveNumber(
  args: Record<string, string | true>,
  name: string,
  fallback: number,
): number {
  const value = args[name];
  if (value === undefined) return fallback;
  const parsedNumber = typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(parsedNumber) || parsedNumber <= 0) {
    throw new CliArgsError(`--${name} tiene que ser un número mayor que 0 (recibí "${value}").`);
  }
  return parsedNumber;
}

const PRICES = ["input-price", "cache-read-price", "output-price"] as const;

/**
 * Precios en USD por millón de tokens: los tres o ninguno. La caché leída va
 * aparte porque su precio cambia según el modelo (no es un múltiplo fijo de
 * la entrada). Se validan antes de llamar a la API, para no gastar plata y
 * después mostrar "$NaN".
 */
export function readPrices(
  args: Record<string, string | true>,
): { input: number; cacheRead: number; output: number } | null {
  const given = PRICES.filter((p) => args[p] !== undefined);
  if (given.length === 0) return null;
  if (given.length < PRICES.length) {
    throw new CliArgsError(
      `Pasá los tres precios (${PRICES.map((p) => `--${p}`).join(", ")}) o ninguno.`,
    );
  }
  return {
    input: positiveNumber(args, "input-price", 0),
    cacheRead: positiveNumber(args, "cache-read-price", 0),
    output: positiveNumber(args, "output-price", 0),
  };
}
