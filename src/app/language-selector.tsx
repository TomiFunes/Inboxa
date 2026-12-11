"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LANGUAGES, type Language } from "@/lib/i18n/languages";

type Props = {
  current: Language;
  /** Accessible name of the group ("Language" / "Idioma"). */
  label: string;
  names: Record<Language, string>;
  /** Server Action that saves the language (cookie and profile). */
  action: (language: Language) => Promise<void>;
};

export function LanguageSelector({ current, label, names, action }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // <html lang> stays fixed in the layout (reading the cookie there would make
  // the whole app dynamic). It is fixed here, in the browser, for screen readers.
  useEffect(() => {
    document.documentElement.lang = current;
  }, [current]);

  function choose(language: Language) {
    start(async () => {
      await action(language);
      router.refresh();
    });
  }

  return (
    <nav aria-label={label} className="flex gap-1 text-sm">
      {LANGUAGES.map((language) => {
        const isCurrent = language === current;
        return (
          <button
            key={language}
            type="button"
            onClick={() => choose(language)}
            disabled={isCurrent || pending}
            aria-current={isCurrent ? "true" : undefined}
            className="rounded-lg px-2.5 py-1 text-muted-foreground transition-colors hover:bg-muted disabled:cursor-default disabled:hover:bg-transparent aria-[current=true]:text-foreground aria-[current=true]:underline aria-[current=true]:decoration-primary aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-4"
          >
            {names[language]}
          </button>
        );
      })}
    </nav>
  );
}
