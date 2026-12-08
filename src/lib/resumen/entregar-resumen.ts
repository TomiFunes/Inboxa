import type { MailConnector } from "@/lib/correo/tipos";
import type { Idioma } from "@/lib/idioma/idiomas";
import type { MailDeLaCorrida } from "@/lib/procesamiento/procesar-bandeja";
import type { AlmacenResumenes } from "./almacen";
import { armarResumen, nombreEtiquetaResumenes } from "./armar-resumen";
import { contenidoDeResumen, fechaLocal } from "./contenido";

export type DependenciasResumen = {
  conector: MailConnector;
  almacen: AlmacenResumenes;
  ahora?: () => Date;
};

export type UsuarioDelResumen = { id: string; zonaHoraria: string };

/**
 * Deja en la bandeja del usuario el resumen de los mails de una corrida y lo
 * guarda. `idioma` es el del PERFIL. Sin mails no hace nada (devuelve null).
 * Si el proveedor falla, el error se propaga y no se guarda nada.
 */
export async function entregarResumen(
  usuario: UsuarioDelResumen,
  idioma: Idioma,
  mails: MailDeLaCorrida[],
  { conector, almacen, ahora = () => new Date() }: DependenciasResumen,
): Promise<string | null> {
  if (mails.length === 0) return null;

  // Con la etiqueta del último resumen: si cambió el idioma, se renombra esa
  // misma en vez de crear una segunda.
  const etiqueta = await conector.asegurarCarpeta({
    id: await almacen.ultimaEtiqueta(usuario.id),
    nombre: nombreEtiquetaResumenes(idioma),
  });
  const fecha = fechaLocal(ahora(), usuario.zonaHoraria);
  const contenido = contenidoDeResumen(mails);
  const mailInsertadoId = await conector.insertarEnBandeja({
    ...armarResumen(contenido, idioma, fecha),
    carpetaId: etiqueta.id,
  });
  return almacen.guardar(
    usuario.id,
    { fecha, contenido, mailInsertadoId, etiquetaId: etiqueta.id },
    mails.map((m) => m.mailId),
  );
}
