"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LANGUAGES, type Language } from "@/lib/i18n/languages";

type Props = {
  current: Language;
  /** Nombre accesible del grupo ("Language" / "Idioma"). */
  label: string;
  names: Record<Language, string>;
  /** Server Action que guarda el idioma (cookie y perfil). */
  action: (language: Language) => Promise<void>;
};

export function LanguageSelector({ current, label, names, action }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // <html lang> queda fijo en el layout (leer la cookie ahí volvería dinámica
  // toda la app). Se corrige acá, en el navegador, para lectores de pantalla.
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
            className="rounded-full px-3 py-1 text-zinc-600 transition-colors hover:bg-black/5 disabled:cursor-default aria-[current=true]:font-semibold aria-[current=true]:text-black dark:text-zinc-400 dark:hover:bg-white/10 dark:aria-[current=true]:text-white"
          >
            {names[language]}
          </button>
        );
      })}
    </nav>
  );
}
