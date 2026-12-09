/**
 * What shows while loading. No words, on purpose: it is prerendered before
 * knowing the visitor's language, and a "Loading…" would flash English
 * to someone who chose Spanish.
 */
export function Skeleton({ variant = "page" }: { variant?: "page" | "block" }) {
  const blocks = (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col items-center gap-3">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-72 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-60 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
  if (variant === "block") return blocks;
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-6 dark:bg-black">
      {blocks}
    </main>
  );
}
