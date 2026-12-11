import Link from "next/link";
import { Suspense } from "react";
import { LanguageSwitch } from "./language-switch";

/** Header of the public pages (home, login): the brand and the language. */
export function SiteHeader() {
  return (
    <header>
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          {"Inboxa" /* the brand is not translated */}
        </Link>
        {/* Reads the cookie: Suspense keeps the rest of the page static. */}
        <Suspense fallback={null}>
          <LanguageSwitch />
        </Suspense>
      </div>
    </header>
  );
}
