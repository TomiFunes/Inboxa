"use client";

import { useState } from "react";
import { authCliente } from "@/lib/auth/cliente";
import { PERMISO_GMAIL } from "@/lib/auth/permisos";

export function BotonConectarGmail({
  texto,
  redirigiendo,
  noPudimosConectar,
}: {
  texto: string;
  redirigiendo: string;
  noPudimosConectar: string;
}) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function conectar() {
    setCargando(true);
    setError(null);
    // Pide el permiso de Gmail sobre la MISMA cuenta de Google del login
    // (autorización incremental). Google muestra qué va a poder hacer Inboxa.
    const { error } = await authCliente.linkSocial({
      provider: "google",
      scopes: [PERMISO_GMAIL],
      callbackURL: "/panel",
      errorCallbackURL: "/panel?error=gmail",
    });
    if (error) {
      setError(noPudimosConectar);
      setCargando(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={conectar}
        disabled={cargando}
        className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {cargando ? redirigiendo : texto}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
