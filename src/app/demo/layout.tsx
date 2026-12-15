import { Suspense } from "react";
import { getCookieLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { DemoControls, DemoHeader } from "./demo-views";

// The public demo: the panel with sample data, no session. The header reads the
// language cookie, so it goes in Suspense with a wordless fallback.
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <>
      <Suspense fallback={<div className="h-33 border-b border-border sm:h-23" />}>
        <DemoHeaderSection />
      </Suspense>
      {children}
    </>
  );
}

async function DemoHeaderSection() {
  const language = await getCookieLanguage();
  const texts = textsFor(language);
  return <DemoHeader texts={texts} controls={<DemoControls language={language} texts={texts} />} />;
}
