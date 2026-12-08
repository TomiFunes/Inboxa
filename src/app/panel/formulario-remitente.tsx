"use client";

import { useActionState } from "react";
import type { EstadoRemitente } from "./acciones-remitentes";

/** Agregar una dirección personal. Recibe solo sus textos. */
export function FormularioRemitente({
  accion,
  placeholder,
  texto,
  textoAgregando,
}: {
  accion: (anterior: EstadoRemitente, formulario: FormData) => Promise<EstadoRemitente>;
  placeholder: string;
  texto: string;
  textoAgregando: string;
}) {
  const [estado, agregar, agregando] = useActionState<EstadoRemitente, FormData>(accion, {
    estado: "inicial",
  });

  return (
    <form action={agregar} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="email"
          name="email"
          required
          aria-label={placeholder}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-full border border-black/10 bg-white px-4 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={agregando}
          className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          {agregando ? textoAgregando : texto}
        </button>
      </div>
      {estado.estado === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {estado.mensaje}
        </p>
      )}
    </form>
  );
}
