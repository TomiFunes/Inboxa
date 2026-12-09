"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { ProcessingState } from "./actions";

/**
 * "Procesar ahora": corre la clasificación y muestra el resultado. Recibe solo
 * sus textos; el aviso de reconexión llega ya armado desde la página.
 */
export function ProcessButton({
  action,
  text,
  processingText,
  reconnectNotice,
}: {
  action: () => Promise<ProcessingState>;
  text: string;
  processingText: string;
  reconnectNotice: ReactNode;
}) {
  const [state, processNow, processing] = useActionState<ProcessingState | null>(
    action,
    null,
  );

  if (state?.status === "reconectar") return reconnectNotice;

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => startTransition(processNow)}
        disabled={processing}
        className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {processing ? processingText : text}
      </button>
      {state?.status === "ok" && (
        <p role="status" className="max-w-md text-center text-sm text-zinc-600 dark:text-zinc-400">
          {state.message}
        </p>
      )}
      {state?.status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      )}
    </div>
  );
}
