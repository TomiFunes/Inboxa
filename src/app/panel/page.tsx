import { Suspense } from "react";
import { verificarSesion } from "@/lib/auth/sesion";
import { obtenerConectorDeCorreo } from "@/lib/correo/conector";
import { mailsDeLasUltimas24Horas } from "@/lib/correo/recientes";
import { VistaPanel } from "./vista-panel";
import { ConectarGmail, ListaMails } from "./vista-correo";

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center text-zinc-500">
          Cargando…
        </main>
      }
    >
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}

async function Panel({ searchParams }: Pick<PageProps<"/panel">, "searchParams">) {
  // Verificación real contra la base: si no hay sesión válida, redirige.
  const { user } = await verificarSesion();
  const { error } = await searchParams;
  return (
    <VistaPanel nombre={user.name} horaEntrada={user.horaEntrada}>
      {/* Gmail puede tardar: el saludo se muestra ya y los mails llegan después. */}
      <Suspense fallback={<p className="text-zinc-500">Buscando tus mails…</p>}>
        <SeccionCorreo
          usuarioId={user.id}
          zonaHoraria={user.zonaHoraria}
          volvioConError={error === "gmail"}
        />
      </Suspense>
    </VistaPanel>
  );
}

async function SeccionCorreo({
  usuarioId,
  zonaHoraria,
  volvioConError,
}: {
  usuarioId: string;
  zonaHoraria: string;
  volvioConError: boolean;
}) {
  const conector = await obtenerConectorDeCorreo(usuarioId);
  if (!conector) {
    return <ConectarGmail motivo={volvioConError ? "error" : "nuevo"} />;
  }
  const resultado = await mailsDeLasUltimas24Horas(conector);
  if (resultado.estado === "reconectar") {
    return <ConectarGmail motivo="reconectar" />;
  }
  return <ListaMails mails={resultado.mails} zonaHoraria={zonaHoraria} />;
}
