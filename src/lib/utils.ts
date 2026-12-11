import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names (conditionals allowed, like `open && "block"`) and lets the
 * last conflicting Tailwind class win: cn("px-2", "px-4") → "px-4". The same
 * helper shadcn/ui components use.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
