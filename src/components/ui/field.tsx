import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// border-input, not border-border: the edge is what shows where a field is,
// so it needs 3:1 against the page (the divider color is only 1.2:1).
const field =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-60";

/** Native controls, styled: they work in a <form> without JavaScript. */
export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(field, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(field, "pr-8", className)} {...props} />;
}
