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

/**
 * Precios en USD por millón de tokens: los dos o ninguno. Se validan antes
 * de llamar a la API, para no gastar plata y después mostrar "$NaN".
 */
export function leerPrecios(
  args: Record<string, string | true>,
): { entrada: number; salida: number } | null {
  const hayEntrada = args["precio-entrada"] !== undefined;
  const haySalida = args["precio-salida"] !== undefined;
  if (!hayEntrada && !haySalida) return null;
  if (hayEntrada !== haySalida) {
    throw new ErrorArgumentos("Pasá los dos precios (--precio-entrada y --precio-salida) o ninguno.");
  }
  return {
    entrada: numeroPositivo(args, "precio-entrada", 0),
    salida: numeroPositivo(args, "precio-salida", 0),
  };
}
