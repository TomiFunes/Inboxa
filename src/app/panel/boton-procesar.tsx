"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { EstadoProcesamiento } from "./acciones";

/**
 * "Procesar ahora": corre la clasificación y muestra el resultado. Recibe solo
 * sus textos; el aviso de reconexión llega ya armado desde la página.
 */
export function BotonProcesar({
  accion,
  texto,
  textoProcesando,
  avisoReconectar,
}: {
  accion: () => Promise<EstadoProcesamiento>;
  texto: string;
  textoProcesando: string;
  avisoReconectar: ReactNode;
}) {
  const [estado, procesar, procesando] = useActionState<EstadoProcesamiento | null>(
    accion,
    null,
  );

  if (estado?.estado === "reconectar") return avisoReconectar;

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => startTransition(procesar)}
        disabled={procesando}
        className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {procesando ? textoProcesando : texto}
      </button>
      {estado?.estado === "ok" && (
        <p role="status" className="max-w-md text-center text-sm text-zinc-600 dark:text-zinc-400">
          {estado.mensaje}
        </p>
      )}
      {estado?.estado === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {estado.mensaje}
        </p>
      )}
    </div>
  );
}
