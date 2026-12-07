/**
 * Lo que se ve mientras carga. Sin palabras, a propósito: se pre-genera antes
 * de saber el idioma del visitante, y un "Loading…" le mostraría un instante
 * de inglés a quien eligió español.
 */
export function Esqueleto({ variante = "pagina" }: { variante?: "pagina" | "bloque" }) {
  const bloques = (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col items-center gap-3">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-72 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-60 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
  if (variante === "bloque") return bloques;
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-6 dark:bg-black">
      {bloques}
    </main>
  );
}
