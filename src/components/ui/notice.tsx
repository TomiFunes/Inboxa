import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: "text-muted-foreground",
  success: "text-success",
  warning: "rounded-lg bg-warning px-4 py-3 text-warning-foreground",
  error: "text-destructive",
} as const;

/**
 * A short message about what just happened. An error is an "alert" (screen
 * readers announce it at once); everything else is a polite "status".
 */
export function Notice({
  tone,
  className,
  children,
}: {
  tone: keyof typeof tones;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cn("text-sm", tones[tone], className)}>
      {children}
    </p>
  );
}
