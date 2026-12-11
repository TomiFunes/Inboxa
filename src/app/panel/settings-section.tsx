import type { ReactNode } from "react";

/**
 * One group of settings: what it is on the left, its controls on the right
 * (stacked on narrow screens). The region is named by its title.
 */
export function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const titleId = `${id}-title`;
  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-4 border-t border-border py-8 md:grid-cols-[14rem_1fr] md:gap-10"
    >
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}
