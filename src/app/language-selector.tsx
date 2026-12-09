"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IDIOMAS, type Idioma } from "@/lib/i18n/languages";

type Props = {
  actual: Idioma;
  /** Nombre accesible del grupo ("Language" / "Idioma"). */
  etiqueta: string;
  nombres: Record<Idioma, string>;
  /** Server Action que guarda el idioma (cookie y perfil). */
  accion: (idioma: Idioma) => Promise<void>;
};

export function SelectorIdioma({ actual, etiqueta, nombres, accion }: Props) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();

  // <html lang> queda fijo en el layout (leer la cookie ahí volvería dinámica
  // toda la app). Se corrige acá, en el navegador, para lectores de pantalla.
  useEffect(() => {
    document.documentElement.lang = actual;
  }, [actual]);

  function elegir(idioma: Idioma) {
    iniciar(async () => {
      await accion(idioma);
      router.refresh();
    });
  }

  return (
    <nav aria-label={etiqueta} className="flex gap-1 text-sm">
      {IDIOMAS.map((idioma) => {
        const esActual = idioma === actual;
        return (
          <button
            key={idioma}
            type="button"
            onClick={() => elegir(idioma)}
            disabled={esActual || pendiente}
            aria-current={esActual ? "true" : undefined}
            className="rounded-full px-3 py-1 text-zinc-600 transition-colors hover:bg-black/5 disabled:cursor-default aria-[current=true]:font-semibold aria-[current=true]:text-black dark:text-zinc-400 dark:hover:bg-white/10 dark:aria-[current=true]:text-white"
          >
            {nombres[idioma]}
          </button>
        );
      })}
    </nav>
  );
}
