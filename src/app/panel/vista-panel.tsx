import { BotonCerrarSesion } from "./boton-cerrar-sesion";

type Props = {
  nombre: string;
  horaEntrada: string;
};

export function VistaPanel({ nombre, horaEntrada }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-50 px-6 font-sans dark:bg-black">
      <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
        Hola, {nombre}
      </h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Tu resumen va a estar listo antes de las {horaEntrada}.
      </p>
      <BotonCerrarSesion />
    </main>
  );
}
