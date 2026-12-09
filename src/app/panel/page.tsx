import { Suspense } from "react";
import { verificarSesion } from "@/lib/auth/session";
import { obtenerConectorDeCorreo } from "@/lib/mail/connector";
import { mailsDeLasUltimas24Horas } from "@/lib/mail/recent";
import type { Idioma } from "@/lib/i18n/languages";
import { obtenerIdioma, obtenerTextos } from "@/lib/i18n/server";
import type { Textos } from "@/lib/i18n/texts";
import { AlmacenRemitentesPrisma } from "@/lib/senders/prisma-store";
import { ultimosResumenes } from "@/lib/summary/queries";
import { Esqueleto } from "../skeleton";
import { procesarAhora } from "./actions";
import { agregarRemitente, quitarRemitente } from "./sender-actions";
import { BotonProcesar } from "./process-button";
import { VistaPanel } from "./panel-view";
import { VistaRemitentes } from "./senders-view";
import { VistaResumenes } from "./summaries-view";
import { ConectarGmail, ListaMails } from "./mail-view";

// "Procesar ahora" clasifica hasta 200 mails con IA: puede tardar más que el
// límite por defecto de la plataforma. maxDuration de la página también rige
// para sus Server Actions (guía de Next: route-segment-config/maxDuration).
export const maxDuration = 300;

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}

async function Panel({ searchParams }: Pick<PageProps<"/panel">, "searchParams">) {
  // Verificación real contra la base: si no hay sesión válida, redirige.
  const { user } = await verificarSesion();
  const [{ error }, idioma, textos] = await Promise.all([
    searchParams,
    obtenerIdioma(),
    obtenerTextos(),
  ]);
  return (
    <VistaPanel nombre={user.name} horaEntrada={user.horaEntrada} textos={textos.panel}>
      {/* Gmail puede tardar: el saludo se muestra ya y los mails llegan después. */}
      <Suspense fallback={<Esqueleto variante="bloque" />}>
        <SeccionCorreo
          usuarioId={user.id}
          zonaHoraria={user.zonaHoraria}
          volvioConError={error === "gmail"}
          idioma={idioma}
          textos={textos}
        />
      </Suspense>
      <Suspense fallback={<Esqueleto variante="bloque" />}>
        <SeccionRemitentes usuarioId={user.id} textos={textos} />
      </Suspense>
    </VistaPanel>
  );
}

async function SeccionCorreo({
  usuarioId,
  zonaHoraria,
  volvioConError,
  idioma,
  textos,
}: {
  usuarioId: string;
  zonaHoraria: string;
  volvioConError: boolean;
  idioma: Idioma;
  textos: Textos;
}) {
  const conector = await obtenerConectorDeCorreo(usuarioId);
  if (!conector) {
    return <ConectarGmail motivo={volvioConError ? "error" : "nuevo"} textos={textos} />;
  }
  const resultado = await mailsDeLasUltimas24Horas(conector);
  if (resultado.estado === "reconectar") {
    return <ConectarGmail motivo="reconectar" textos={textos} />;
  }
  return (
    <>
      <BotonProcesar
        accion={procesarAhora}
        texto={textos.procesar.boton}
        textoProcesando={textos.procesar.procesando}
        avisoReconectar={<ConectarGmail motivo="reconectar" textos={textos} />}
      />
      <Suspense fallback={<Esqueleto variante="bloque" />}>
        <SeccionResumenes usuarioId={usuarioId} idioma={idioma} textos={textos} />
      </Suspense>
      <ListaMails
        mails={resultado.mails}
        zonaHoraria={zonaHoraria}
        idioma={idioma}
        textos={textos.correo}
      />
    </>
  );
}

async function SeccionResumenes({
  usuarioId,
  idioma,
  textos,
}: {
  usuarioId: string;
  idioma: Idioma;
  textos: Textos;
}) {
  const resumenes = await ultimosResumenes(usuarioId);
  return <VistaResumenes resumenes={resumenes} idioma={idioma} textos={textos} />;
}

async function SeccionRemitentes({ usuarioId, textos }: { usuarioId: string; textos: Textos }) {
  const remitentes = await new AlmacenRemitentesPrisma().listar(usuarioId);
  return (
    <VistaRemitentes
      remitentes={remitentes}
      textos={textos.remitentes}
      agregar={agregarRemitente}
      quitar={quitarRemitente}
    />
  );
}
