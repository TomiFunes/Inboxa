import Link from "next/link";
import type { ReactNode } from "react";
import type { Texts } from "@/lib/i18n/texts";
import { PanelNav } from "./panel-nav";
import { SignOutButton } from "./sign-out-button";

/**
 * The panel's top bar: brand, Today / Settings, language and sign out. The
 * language selector comes built from the layout, so this view stays testable.
 */
export function PanelHeader({
  texts,
  languageSelector,
}: {
  texts: Pick<Texts, "nav" | "panel">;
  languageSelector: ReactNode;
}) {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href="/panel" className="text-lg font-bold tracking-tight">
          {"Inboxa" /* the brand is not translated */}
        </Link>
        <PanelNav label={texts.nav.label} today={texts.nav.today}
          history={texts.nav.history}
          settings={texts.nav.settings}
        />
        <div className="ml-auto flex items-center gap-2">
          {languageSelector}
          <SignOutButton text={texts.panel.signOut} signingOutText={texts.panel.signingOut} />
        </div>
      </div>
    </header>
  );
}
