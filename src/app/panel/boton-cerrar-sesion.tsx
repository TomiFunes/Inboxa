"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authCliente } from "@/lib/auth/cliente";

export function BotonCerrarSesion({
  texto,
  textoCerrando,
}: {
  texto: string;
  textoCerrando: string;
}) {
  const router = useRouter();
  const [cerrando, setCerrando] = useState(false);

  async function salir() {
    setCerrando(true);
    // Borra la sesión en la base y la cookie del navegador.
    await authCliente.signOut();
    router.replace("/login");
    // Descarta lo que Next tenga en caché de páginas de la sesión anterior.
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={salir}
      disabled={cerrando}
      className="rounded-full border border-black/10 px-5 py-2 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-60 dark:border-white/20 dark:hover:bg-white/10"
    >
      {cerrando ? textoCerrando : texto}
    </button>
  );
}
