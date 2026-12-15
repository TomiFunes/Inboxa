import Link from "next/link";
import type { ReactNode } from "react";
import type { Texts } from "@/lib/i18n/texts";
import { PanelNav } from "./panel-nav";
import { SignOutButton } from "./sign-out-button";

/**
 * The panel's top bar: brand, Today / History / Settings, theme, language and
 * sign out. The theme and language selectors come built from the layout, so
 * this view stays testable. The demo reuses it under `/demo`, with its own exit
 * instead of signing out.
 */
export function PanelHeader({
  texts,
  controls,
  basePath = "/panel",
  exit,
}: {
  texts: Pick<Texts, "nav" | "panel">;
  controls: ReactNode;
  basePath?: string;
  /** Replaces the sign-out button (the demo has no session). */
  exit?: ReactNode;
}) {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href={basePath} className="text-lg font-bold tracking-tight">
          {"Inboxa" /* the brand is not translated */}
        </Link>
        <PanelNav
          basePath={basePath}
          label={texts.nav.label}
          today={texts.nav.today}
          history={texts.nav.history}
          settings={texts.nav.settings}
        />
        <div className="ml-auto flex items-center gap-2">
          {controls}
          {exit ?? (
            <SignOutButton text={texts.panel.signOut} signingOutText={texts.panel.signingOut} />
          )}
        </div>
      </div>
    </header>
  );
}
