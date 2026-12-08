/**
 * Lee argumentos de consola del estilo `--clave valor` y `--flag`.
 * Alcanza para los scripts de evaluación sin sumar una dependencia.
 */
export function leerArgumentos(argv: string[]): Record<string, string | true> {
  const argumentos: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const actual = argv[i];
    if (!actual.startsWith("--")) continue;
    const siguiente = argv[i + 1];
    if (siguiente !== undefined && !siguiente.startsWith("--")) {
      argumentos[actual.slice(2)] = siguiente;
      i++;
    } else {
      argumentos[actual.slice(2)] = true;
    }
  }
  return argumentos;
}

/** Un argumento con un valor que no sirve: el mensaje dice cuál y por qué. */
export class ErrorArgumentos extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorArgumentos";
  }
}

/** `--nombre` como número mayor que 0, o `porDefecto` si no se pasó. */
export function numeroPositivo(
  args: Record<string, string | true>,
  nombre: string,
  porDefecto: number,
): number {
  const valor = args[nombre];
  if (valor === undefined) return porDefecto;
  const numero = typeof valor === "string" ? Number(valor) : NaN;
  if (!Number.isFinite(numero) || numero <= 0) {
    throw new ErrorArgumentos(`--${nombre} tiene que ser un número mayor que 0 (recibí "${valor}").`);
  }
  return numero;
}

const PRECIOS = ["precio-entrada", "precio-cache-leida", "precio-salida"] as const;

/**
 * Precios en USD por millón de tokens: los tres o ninguno. La caché leída va
 * aparte porque su precio cambia según el modelo (no es un múltiplo fijo de
 * la entrada). Se validan antes de llamar a la API, para no gastar plata y
 * después mostrar "$NaN".
 */
export function leerPrecios(
  args: Record<string, string | true>,
): { entrada: number; cacheLeida: number; salida: number } | null {
  const presentes = PRECIOS.filter((p) => args[p] !== undefined);
  if (presentes.length === 0) return null;
  if (presentes.length < PRECIOS.length) {
    throw new ErrorArgumentos(
      `Pasá los tres precios (${PRECIOS.map((p) => `--${p}`).join(", ")}) o ninguno.`,
    );
  }
  return {
    entrada: numeroPositivo(args, "precio-entrada", 0),
    cacheLeida: numeroPositivo(args, "precio-cache-leida", 0),
    salida: numeroPositivo(args, "precio-salida", 0),
  };
}
