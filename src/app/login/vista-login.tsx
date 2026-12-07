import type { ReactNode } from "react";
import type { Textos } from "@/lib/idioma/textos";
import { BotonGoogle } from "./boton-google";

/** Aviso cuando Google devolvió un error al volver del login. */
export function AvisoErrorLogin({ texto }: { texto: string }) {
  return (
    <p role="alert" className="text-sm text-red-600">
      {texto}
    </p>
  );
}

/**
 * Pantalla de /login. `children` es el aviso de error, si lo hay.
 */
export function VistaLogin({
  textos,
  children,
}: {
  textos: Textos["login"];
  children?: ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 font-sans dark:bg-black">
      <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
        {textos.titulo}
      </h1>
      <p className="max-w-sm text-center text-zinc-600 dark:text-zinc-400">
        {textos.subtitulo}
      </p>
      {children}
      <BotonGoogle textos={textos} />
    </main>
  );
}
