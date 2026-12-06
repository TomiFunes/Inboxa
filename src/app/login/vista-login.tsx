import type { ReactNode } from "react";
import { BotonGoogle } from "./boton-google";

/** Aviso cuando Google devolvió un error al volver del login. */
export function AvisoErrorLogin() {
  return (
    <p role="alert" className="text-sm text-red-600">
      El inicio de sesión con Google no se completó. Probá de nuevo.
    </p>
  );
}

/**
 * Parte fija de /login: se pre-genera y carga al instante.
 * `children` es la parte que depende de la request (avisos), que la página
 * pone dentro de un <Suspense>.
 */
export function VistaLogin({ children }: { children?: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 font-sans dark:bg-black">
      <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
        Entrar a Inboxa
      </h1>
      <p className="max-w-sm text-center text-zinc-600 dark:text-zinc-400">
        Usá la cuenta de Google de tu trabajo.
      </p>
      {children}
      <BotonGoogle />
    </main>
  );
}
