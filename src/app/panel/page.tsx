import { Suspense } from "react";
import { verificarSesion } from "@/lib/auth/sesion";
import { VistaPanel } from "./vista-panel";

export default function PanelPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center text-zinc-500">
          Cargando…
        </main>
      }
    >
      <Panel />
    </Suspense>
  );
}

async function Panel() {
  // Verificación real contra la base: si no hay sesión válida, redirige.
  const { user } = await verificarSesion();
  return <VistaPanel nombre={user.name} horaEntrada={user.horaEntrada} />;
}
