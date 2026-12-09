/**
 * Corre `fn` sobre cada ítem con, como mucho, `limite` a la vez. Devuelve los
 * resultados en el orden de `items`, incluidos los rechazos (como
 * Promise.allSettled), para que un ítem que falla no corte a los demás.
 */
export async function inParallel<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;

  // Cada "trabajador" toma el próximo ítem libre hasta que no quede ninguno.
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await fn(items[i]) };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}
