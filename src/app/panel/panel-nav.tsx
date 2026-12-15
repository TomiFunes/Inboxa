"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Today / History / Settings. The page on screen is marked for screen readers too (aria-current). */
export function PanelNav({
  basePath = "/panel",
  label,
  today,
  history,
  settings,
}: {
  basePath?: string;
  label: string;
  today: string;
  history: string;
  settings: string;
}) {
  const pathname = usePathname();
  const links = [
    { href: basePath, name: today },
    { href: `${basePath}/history`, name: history },
    { href: `${basePath}/settings`, name: settings },
  ];
  return (
    <nav aria-label={label} className="flex gap-1">
      {links.map(({ href, name }) => {
        const current = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm transition-colors hover:text-foreground",
              current
                ? "text-foreground underline decoration-primary decoration-2 underline-offset-8"
                : "text-muted-foreground",
            )}
          >
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
