import { Suspense } from "react";
import { getTexts } from "@/lib/i18n/server";
import { LanguageSwitch } from "../language-switch";
import { ThemeSwitch } from "../theme-switch";
import { PanelHeader } from "./panel-header";

// The header reads the language (cookie): it goes in Suspense, with a wordless
// fallback. A layout is NOT an auth check (it does not re-render on every
// navigation): every panel page calls verifySession() itself.
export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <>
      <Suspense fallback={<div className="h-24 border-b border-border sm:h-14" />}>
        <PanelHeaderSection />
      </Suspense>
      {children}
    </>
  );
}

async function PanelHeaderSection() {
  const texts = await getTexts();
  return (
    <PanelHeader
      texts={texts}
      controls={
        <>
          <ThemeSwitch />
          <LanguageSwitch />
        </>
      }
    />
  );
}
