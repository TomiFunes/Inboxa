import { Suspense } from "react";
import { verificarSesion } from "@/lib/auth/sesion";
import { obtenerConectorDeCorreo } from "@/lib/correo/conector";
import { mailsDeLasUltimas24Horas } from "@/lib/correo/recientes";
import type { Idioma } from "@/lib/idioma/idiomas";
import { obtenerIdioma, obtenerTextos } from "@/lib/idioma/servidor";
import type { Textos } from "@/lib/idioma/textos";
import { AlmacenRemitentesPrisma } from "@/lib/remitentes/almacen-prisma";
import { ultimosResumenes } from "@/lib/resumen/consultas";
import { Esqueleto } from "../esqueleto";
import { procesarAhora } from "./acciones";
import { agregarRemitente, quitarRemitente } from "./acciones-remitentes";
import { BotonProcesar } from "./boton-procesar";
import { VistaPanel } from "./vista-panel";
import { VistaRemitentes } from "./vista-remitentes";
import { VistaResumenes } from "./vista-resumenes";
import { ConectarGmail, ListaMails } from "./vista-correo";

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
