/**
 * Corre `fn` sobre cada ítem con, como mucho, `limite` a la vez. Devuelve los
 * resultados en el orden de `items`, incluidos los rechazos (como
 * Promise.allSettled), para que un ítem que falla no corte a los demás.
 */
export async function enParalelo<T, R>(
  items: T[],
  limite: number,
  fn: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const resultados: PromiseSettledResult<R>[] = new Array(items.length);
  let siguiente = 0;

  // Cada "trabajador" toma el próximo ítem libre hasta que no quede ninguno.
  async function trabajador() {
    while (siguiente < items.length) {
      const i = siguiente++;
      try {
        resultados[i] = { status: "fulfilled", value: await fn(items[i]) };
      } catch (reason) {
        resultados[i] = { status: "rejected", reason };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limite, items.length) }, trabajador),
  );
  return resultados;
}
