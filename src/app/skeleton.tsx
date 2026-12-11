/**
 * What shows while loading. No words, on purpose: it is prerendered before
 * knowing the visitor's language, and a "Loading…" would flash English
 * to someone who chose Spanish. The pulse stops under reduced motion (globals.css).
 */
export function Skeleton({ variant = "page" }: { variant?: "page" | "block" }) {
  const blocks = (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col items-start gap-3">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-muted" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
      <div className="h-4 w-60 max-w-full animate-pulse rounded bg-muted" />
    </div>
  );
  if (variant === "block") return blocks;
  return <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">{blocks}</main>;
}
