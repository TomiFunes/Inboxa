import type { FailureKind } from "@/lib/schedule/store";

/**
 * Today's automatic run failed. A "reconnect" failure shows nothing here: the
 * mail section already checks Gmail live and shows its own reconnect notice.
 */
export function FailedRunNotice({ kind, text }: { kind: FailureKind | null; text: string }) {
  if (kind !== "config" && kind !== "generic") return null;
  return (
    <p
      role="status"
      className="w-full max-w-xl rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      {text}
    </p>
  );
}
