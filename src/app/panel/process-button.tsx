"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { ProcessingState } from "./actions";

/**
 * "Process now": runs the classification and shows the result. It receives only
 * its texts; the reconnect notice comes already built from the page.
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

  if (state?.status === "reconnect") return reconnectNotice;

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" onClick={() => startTransition(processNow)} disabled={processing}>
        {processing ? processingText : text}
      </Button>
      {state?.status === "ok" && <Notice tone="info">{state.message}</Notice>}
      {state?.status === "error" && <Notice tone="error">{state.message}</Notice>}
    </div>
  );
}
