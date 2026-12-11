import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const variants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "border border-border bg-card text-foreground hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        md: "h-10 px-4 text-sm",
        sm: "h-8 px-3 text-sm",
      },
    },
    // A link-styled button has no box: no height or padding of its own.
    compoundVariants: [{ variant: "link", class: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonVariants = VariantProps<typeof variants>;

/**
 * The button classes, for elements that look like a button but are not one
 * (a <Link> to /login, for example). Conflicts are already resolved.
 */
export function buttonVariants(props?: ButtonVariants): string {
  return cn(variants(props));
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonVariants;

/** type="button" by default: inside a <form>, only an explicit submit sends it. */
export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(variants({ variant, size }), className)} {...props} />;
}
