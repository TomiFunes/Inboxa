import type { ReactNode } from "react";
import { BotonCerrarSesion } from "./boton-cerrar-sesion";

type Props = {
  nombre: string;
  horaEntrada: string;
  /** Sección del correo; la página la pone dentro de un <Suspense>. */
  children?: ReactNode;
};

export function VistaPanel({ nombre, horaEntrada, children }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 py-12 font-sans dark:bg-black">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Hola, {nombre}
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Tu resumen va a estar listo antes de las {horaEntrada}.
        </p>
      </div>
      {children}
      <BotonCerrarSesion />
    </main>
  );
}
