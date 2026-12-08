import { ErrorDeConexionCorreo, type Mail, type MailConnector } from "@/lib/correo/tipos";
import {
  ErrorDeConfiguracionIA,
  type Clasificacion,
  type Clasificador,
  type Confianza,
} from "@/lib/ia/clasificador";
import { prepararMail } from "@/lib/ia/preparar-mail";
import type { Idioma } from "@/lib/idioma/idiomas";
import type { AlmacenRemitentes } from "@/lib/remitentes/almacen";
import { aplicarRemitentesPersonales } from "@/lib/remitentes/regla";
import type { AlmacenProcesamiento, CarpetaGuardada } from "./almacen";
import { nombreDeEtiqueta, type ClaveCarpeta } from "./carpetas";
import { enParalelo } from "./en-paralelo";

/** Solo se miran los mails de las últimas 72 h (ventana fija, sin cursor). */
export const VENTANA_HORAS = 72;
/** Tope de mails por corrida: lo que exceda queda para la próxima. */
export const TOPE_POR_CORRIDA = 200;
/** Llamadas a la IA en paralelo (después de la primera). */
export const EN_PARALELO = 5;

export type DependenciasProcesamiento = {
  conector: MailConnector;
  clasificador: Clasificador;
  almacen: AlmacenProcesamiento;
  /** Las direcciones que el usuario marcó como personales. Sin él, no hay ninguna. */
  remitentes?: Pick<AlmacenRemitentes, "listar">;
  ahora?: () => Date;
};

export type ResultadoProcesamiento = {
  /** Mails clasificados y registrados en esta corrida. */
  procesados: number;
  /** Conversaciones que salieron de la bandeja de entrada. */
  movidos: number;
  /** Clasificados sin confianza alta o sin carpeta: quedaron en la bandeja. */
  dudosos: number;
  /** Fallaron (por ejemplo, la IA no respondió): se reintentan en la próxima corrida. */
  fallidos: number;
  /** Mails clasificados con confianza alta, por carpeta. La interfaz traduce la clave. */
  porCarpeta: Partial<Record<ClaveCarpeta, number>>;
  /** Los mails registrados en esta corrida, el más nuevo primero. */
  mails: MailDeLaCorrida[];
};

/** Lo que hace falta de cada mail de la corrida para armar el resumen. */
export type MailDeLaCorrida = {
  mailId: string;
  remitente: string;
  asunto: string;
  carpeta: ClaveCarpeta | null;
  confianza: Confianza;
  quePide: string;
  plazo: string | null;
  enlace: string;
};

type Accion = "mover" | "marcar" | "nada";

/**
 * Clasifica con IA los mails nuevos de la bandeja de entrada y los ordena.
 * `idioma` es el del PERFIL: define el nombre de las etiquetas y el idioma de
 * "qué pide". Errores de conexión o de configuración cortan la corrida; un
 * error en un mail solo lo deja para la próxima.
 */
export async function procesarBandeja(
  usuarioId: string,
  idioma: Idioma,
  { conector, clasificador, almacen, remitentes, ahora = () => new Date() }: DependenciasProcesamiento,
): Promise<ResultadoProcesamiento> {
  const carpetas = await asegurarEtiquetas(usuarioId, idioma, conector, almacen);
  const pendientes = await pendientesDeClasificar(usuarioId, conector, almacen, ahora());
  const resultado: ResultadoProcesamiento = {
    procesados: 0,
    movidos: 0,
    dudosos: 0,
    fallidos: 0,
    porCarpeta: {},
    mails: [],
  };
  if (pendientes.length === 0) return resultado;

  const hilosProtegidos = await almacen.hilosProtegidos(
    usuarioId,
    pendientes.map((m) => m.hiloId),
  );
  const paraIA = carpetas.map(({ clave, descripcion }) => ({ clave, descripcion }));
  // Una sola lectura por corrida, no una por mail.
  const personales = new Set(
    (await remitentes?.listar(usuarioId))?.map((r) => r.email) ?? [],
  );

  const procesar = async (mail: Mail) => {
    const clasificacion = aplicarRemitentesPersonales(
      await clasificador.clasificar(prepararMail(mail), paraIA, idioma),
      mail.de,
      personales,
    );
    const carpeta = carpetas.find((c) => c.clave === clasificacion.carpeta) ?? null;
    const accion = decidirAccion(clasificacion, carpeta, hilosProtegidos.has(mail.hiloId));
    await aplicarYGuardar(usuarioId, mail, clasificacion, carpeta, accion, conector, almacen);
    return { clasificacion, carpeta, accion };
  };

  // El primero va solo: escribe el caché de las instrucciones, así los demás
  // ya lo leen. Si fueran todos juntos, cada uno pagaría el prompt completo.
  const [primero, ...resto] = pendientes;
  const resultadoPrimero = await enParalelo([primero], 1, procesar);
  // Si el primero ya mostró que falta configuración o conexión, no tiene
  // sentido intentar con los demás.
  if (resultadoPrimero[0].status === "rejected" && cortaLaCorrida(resultadoPrimero[0].reason)) {
    throw resultadoPrimero[0].reason;
  }
  const resultados = [
    ...resultadoPrimero,
    ...(await enParalelo(resto, EN_PARALELO, procesar)),
  ];

  resultados.forEach((r, i) => {
    if (r.status === "rejected") {
      if (cortaLaCorrida(r.reason)) throw r.reason;
      resultado.fallidos++;
      console.warn("[procesamiento] falló", pendientes[i].id, r.reason);
      return;
    }
    const { clasificacion, carpeta, accion } = r.value;
    const mail = pendientes[i];
    resultado.mails.push({
      mailId: mail.id,
      remitente: mail.de,
      asunto: mail.asunto,
      carpeta: carpeta?.clave ?? null,
      confianza: clasificacion.confianza,
      quePide: clasificacion.quePide,
      plazo: clasificacion.plazo,
      enlace: mail.enlace,
    });
    resultado.procesados++;
    if (accion === "mover") resultado.movidos++;
    if (carpeta === null || clasificacion.confianza !== "alta") {
      resultado.dudosos++;
    } else {
      resultado.porCarpeta[carpeta.clave] = (resultado.porCarpeta[carpeta.clave] ?? 0) + 1;
    }
  });
  return resultado;
}

/**
 * Crea las carpetas en la base y las etiquetas en el proveedor. Se hace en
 * cada corrida: así se recrea una etiqueta borrada a mano y se renombran
 * todas si cambió el idioma del perfil.
 */
async function asegurarEtiquetas(
  usuarioId: string,
  idioma: Idioma,
  conector: MailConnector,
  almacen: AlmacenProcesamiento,
): Promise<CarpetaGuardada[]> {
  const carpetas = await almacen.asegurarCarpetas(usuarioId);
  const resultado: CarpetaGuardada[] = [];
  // Una por una: el proveedor puede chocar si se crean dos etiquetas a la vez.
  for (const carpeta of carpetas) {
    const enProveedor = await conector.asegurarCarpeta({
      id: carpeta.idEnProveedor,
      nombre: nombreDeEtiqueta(carpeta.clave, idioma),
    });
    if (enProveedor.id !== carpeta.idEnProveedor) {
      await almacen.guardarIdEnProveedor(carpeta.id, enProveedor.id);
    }
    resultado.push({ ...carpeta, idEnProveedor: enProveedor.id });
  }
  return resultado;
}

/** Mails de la ventana, el más nuevo de cada conversación, sin los ya procesados. */
async function pendientesDeClasificar(
  usuarioId: string,
  conector: MailConnector,
  almacen: AlmacenProcesamiento,
  ahora: Date,
): Promise<Mail[]> {
  const desde = new Date(ahora.getTime() - VENTANA_HORAS * 3_600_000);
  const mails = await conector.listarMailsDesde(desde, { limite: TOPE_POR_CORRIDA });

  // La conversación recibe una sola acción: decide el mensaje más nuevo.
  const masNuevoPorHilo = new Map<string, Mail>();
  for (const mail of mails) {
    const actual = masNuevoPorHilo.get(mail.hiloId);
    if (!actual || mail.fecha > actual.fecha) masNuevoPorHilo.set(mail.hiloId, mail);
  }
  const candidatos = [...masNuevoPorHilo.values()].sort(
    (a, b) => b.fecha.getTime() - a.fecha.getTime(),
  );
  const yaProcesados = await almacen.mailsYaProcesados(
    usuarioId,
    candidatos.map((m) => m.id),
  );
  return candidatos.filter((m) => !yaProcesados.has(m.id));
}

/**
 * Solo sale de la bandeja lo que es seguro: confianza alta, en una carpeta que
 * no se queda en la bandeja, y en una conversación que nunca pasó por una carpeta que queda en la bandeja.
 */
function decidirAccion(
  clasificacion: Clasificacion,
  carpeta: CarpetaGuardada | null,
  hiloProtegido: boolean,
): Accion {
  if (carpeta === null) return "nada";
  const mover =
    clasificacion.confianza === "alta" && !carpeta.quedaEnBandeja && !hiloProtegido;
  return mover ? "mover" : "marcar";
}

async function aplicarYGuardar(
  usuarioId: string,
  mail: Mail,
  clasificacion: Clasificacion,
  carpeta: CarpetaGuardada | null,
  accion: Accion,
  conector: MailConnector,
  almacen: AlmacenProcesamiento,
) {
  // Primero el proveedor y después el registro: si el proveedor falla, el mail
  // no queda registrado y la próxima corrida lo reintenta.
  if (carpeta?.idEnProveedor) {
    if (accion === "mover") {
      await conector.moverConversacionACarpeta(mail.hiloId, carpeta.idEnProveedor);
    } else if (accion === "marcar") {
      await conector.marcarConversacionConCarpeta(mail.hiloId, carpeta.idEnProveedor);
    }
  }
  await almacen.guardarProcesado(usuarioId, {
    mailId: mail.id,
    hiloId: mail.hiloId,
    carpetaId: carpeta?.id ?? null,
    confianza: clasificacion.confianza,
    quePide: clasificacion.quePide,
    plazo: clasificacion.plazo,
    movido: accion === "mover",
    remitente: mail.de,
    asunto: mail.asunto,
    recibidoEn: mail.fecha,
  });
}

function cortaLaCorrida(error: unknown): boolean {
  return error instanceof ErrorDeConexionCorreo || error instanceof ErrorDeConfiguracionIA;
}
