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
