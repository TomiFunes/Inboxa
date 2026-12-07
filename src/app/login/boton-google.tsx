"use client";

import { useState } from "react";
import { authCliente } from "@/lib/auth/cliente";
import type { Textos } from "@/lib/idioma/textos";

export function BotonGoogle({ textos }: { textos: Textos["login"] }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar() {
    setCargando(true);
    setError(null);
    // Better Auth redirige el navegador a Google; al volver, a callbackURL.
    const { error } = await authCliente.signIn.social({
      provider: "google",
      callbackURL: "/panel",
      errorCallbackURL: "/login?error=google",
    });
    if (error) {
      setError(textos.noPudimosConectar);
      setCargando(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={entrar}
        disabled={cargando}
        className="rounded-full bg-black px-6 py-3 font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {cargando ? textos.redirigiendo : textos.continuarConGoogle}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
