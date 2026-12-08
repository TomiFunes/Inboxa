import {
  ErrorDeConexionCorreo,
  type Carpeta,
  type Mail,
  type MailConnector,
  type MailParaInsertar,
  type OpcionesListado,
} from "../tipos";
import { aMail, type MensajeGmail } from "./mensaje";
import { armarMime } from "./mime";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const BANDEJA_DE_ENTRADA = "INBOX";
const SIN_LEER = "UNREAD";
/** Máximo que acepta Gmail por página en messages.list. */
const MAXIMO_POR_PAGINA = 500;
/**
 * Errores 403 que NO se arreglan reconectando: límites de uso (esperar) y la
 * API deshabilitada en Google Cloud (configuración nuestra, no del usuario).
 */
const NO_SE_ARREGLA_RECONECTANDO = [
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "accessNotConfigured",
];

export type OpcionesGmail = {
  /**
   * Devuelve un access token vigente. El conector no sabe de dónde sale
   * (OAuth del usuario hoy, cuenta de servicio del dominio mañana).
   * Se llama en cada pedido: quien lo provee se encarga de renovarlo.
   */
  obtenerToken: () => Promise<string>;
  /** Inyectable para los tests; por defecto, el fetch global. */
  fetch?: typeof fetch;
  /** Cuántos mails se piden en paralelo al leer el detalle. */
  tamanoLote?: number;
  /**
   * Dirección de la cuenta, si ya se conoce. Si no, se pide al perfil de Gmail
   * (una sola vez): así es seguro que es la cuenta conectada.
   */
  email?: string;
};

type RespuestaListado = {
  messages?: { id: string }[];
  nextPageToken?: string;
};

type EtiquetaGmail = { id: string; name: string };

export class GmailConnector implements MailConnector {
  private readonly obtenerToken: () => Promise<string>;
  private readonly fetch: typeof fetch;
  private readonly tamanoLote: number;
  private email: Promise<string> | undefined;

  constructor({ obtenerToken, fetch: f = fetch, tamanoLote = 10, email }: OpcionesGmail) {
    this.obtenerToken = obtenerToken;
    this.fetch = f;
    this.tamanoLote = tamanoLote;
    this.email = email === undefined ? undefined : Promise.resolve(email);
  }

  async listarMailsDesde(
    desde: Date,
    { limite, incluirArchivados = false }: OpcionesListado = {},
  ): Promise<Mail[]> {
    const donde = incluirArchivados ? "-in:sent -in:drafts -in:spam -in:trash" : "in:inbox";
    // Gmail acepta `after:` con segundos desde 1970.
    const q = `${donde} after:${Math.floor(desde.getTime() / 1000)}`;
    const ids: string[] = [];
    let pageToken: string | undefined;

    do {
      const faltan = limite === undefined ? MAXIMO_POR_PAGINA : limite - ids.length;
      const params = new URLSearchParams({
        q,
        maxResults: String(Math.min(MAXIMO_POR_PAGINA, faltan)),
      });
      if (pageToken) params.set("pageToken", pageToken);

      const pagina = await this.pedir<RespuestaListado>(`/messages?${params}`);
      ids.push(...(pagina.messages ?? []).map((m) => m.id));
      pageToken = pagina.nextPageToken;
    } while (pageToken && (limite === undefined || ids.length < limite));

    // El listado solo trae IDs: el detalle se pide de a lotes, en paralelo,
    // para ir rápido sin superar el límite de uso de la API.
    const mails: Mail[] = [];
    const email = ids.length > 0 ? await this.emailDeLaCuenta() : "";
    for (let i = 0; i < ids.length; i += this.tamanoLote) {
      const lote = ids.slice(i, i + this.tamanoLote);
      const mensajes = await Promise.all(
        lote.map((id) =>
          this.pedir<MensajeGmail>(`/messages/${encodeURIComponent(id)}?format=full`),
        ),
      );
      mails.push(
        ...mensajes.map((m) => {
          const mail = aMail(m);
          return { ...mail, enlace: enlaceAConversacion(email, mail.hiloId) };
        }),
      );
    }
    return mails.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }

  async moverConversacionACarpeta(hiloId: string, carpetaId: string): Promise<void> {
    await this.modificarHilo(hiloId, {
      addLabelIds: [carpetaId],
      removeLabelIds: [BANDEJA_DE_ENTRADA],
    });
  }

  async marcarConversacionConCarpeta(hiloId: string, carpetaId: string): Promise<void> {
    await this.modificarHilo(hiloId, { addLabelIds: [carpetaId] });
  }

  async asegurarCarpeta({
    id,
    nombre,
  }: {
    id: string | null;
    nombre: string;
  }): Promise<Carpeta> {
    // En Gmail las "carpetas" son etiquetas. Una sola lectura de la lista
    // alcanza para los tres casos (existe por id, existe por nombre, no existe).
    const { labels = [] } = await this.pedir<{ labels?: EtiquetaGmail[] }>("/labels");

    const mismoNombre = (e: EtiquetaGmail) =>
      e.name.toLocaleLowerCase() === nombre.toLocaleLowerCase();

    const porId = id === null ? undefined : labels.find((e) => e.id === id);
    if (porId) {
      if (porId.name === nombre) return { id: porId.id, nombre: porId.name };
      // Si OTRA etiqueta ya usa el nombre nuevo, Gmail rechazaría el cambio de
      // nombre (409) en cada corrida. Se adopta esa: los mails nuevos van ahí.
      const otra = labels.find((e) => e.id !== porId.id && mismoNombre(e));
      if (otra) return { id: otra.id, nombre: otra.name };
      // Renombrar (y no crear otra) conserva los mails que ya tenía la etiqueta.
      const renombrada = await this.pedir<EtiquetaGmail>(
        `/labels/${encodeURIComponent(porId.id)}`,
        { method: "PATCH", body: JSON.stringify({ name: nombre }) },
      );
      return { id: renombrada.id, nombre: renombrada.name };
    }

    // Los nombres de etiqueta no distinguen mayúsculas: crear "facturas" si
    // existe "Facturas" da error.
    const porNombre = labels.find(mismoNombre);
    if (porNombre) return { id: porNombre.id, nombre: porNombre.name };

    try {
      const creada = await this.pedir<EtiquetaGmail>("/labels", {
        method: "POST",
        body: JSON.stringify({
          name: nombre,
          labelListVisibility: "labelShow",
          messageListVisibility: "show",
        }),
      });
      return { id: creada.id, nombre: creada.name };
    } catch (error) {
      // 409: otra corrida la creó entre la lectura y el POST. Se usa esa.
      if (!(error instanceof ErrorRespuestaGmail && error.status === 409)) throw error;
      const { labels: actuales = [] } = await this.pedir<{ labels?: EtiquetaGmail[] }>(
        "/labels",
      );
      const creadaPorOtra = actuales.find(mismoNombre);
      if (!creadaPorOtra) throw error;
      return { id: creadaPorOtra.id, nombre: creadaPorOtra.name };
    }
  }

  async insertarEnBandeja({ asunto, texto, html, carpetaId }: MailParaInsertar): Promise<string> {
    const email = await this.emailDeLaCuenta();
    const mime = armarMime({ de: email, para: email, asunto, texto, html, fecha: new Date() });
    // messages/insert lo deja en el buzón como si hubiera llegado: no pasa por
    // un servidor de salida ni le llega a nadie más (send sería otra cosa).
    // messages.insert es POST a /messages: el nombre del método no va en la URL
    // (a diferencia de /messages/send y /messages/import).
    const insertado = await this.pedir<{ id: string }>("/messages", {
      method: "POST",
      body: JSON.stringify({
        raw: Buffer.from(mime, "utf8").toString("base64url"),
        labelIds: [BANDEJA_DE_ENTRADA, SIN_LEER, carpetaId],
      }),
    });
    return insertado.id;
  }

  /** Dirección de la cuenta conectada; se pide al perfil una sola vez. */
  private emailDeLaCuenta(): Promise<string> {
    this.email ??= this.pedir<{ emailAddress: string }>("/profile").then(
      (perfil) => perfil.emailAddress,
      (error: unknown) => {
        // Si falló, que el próximo pedido lo intente de nuevo.
        this.email = undefined;
        throw error;
      },
    );
    return this.email;
  }

  private async modificarHilo(
    hiloId: string,
    cambios: { addLabelIds: string[]; removeLabelIds?: string[] },
  ): Promise<void> {
    await this.pedir(`/threads/${encodeURIComponent(hiloId)}/modify`, {
      method: "POST",
      body: JSON.stringify(cambios),
    });
  }

  /** Hace un pedido autenticado a la API y traduce los errores. */
  private async pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
    const token = await this.obtenerToken();
    const respuesta = await this.fetch(`${API}${ruta}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (respuesta.ok) {
      const texto = await respuesta.text();
      return (texto ? JSON.parse(texto) : {}) as T;
    }

    const motivo = await motivoDelError(respuesta);
    if (
      respuesta.status === 401 ||
      (respuesta.status === 403 && !NO_SE_ARREGLA_RECONECTANDO.includes(motivo))
    ) {
      throw new ErrorDeConexionCorreo(
        `Gmail rechazó el acceso (${respuesta.status} ${motivo}). Hay que volver a conectar el correo.`,
      );
    }
    throw new ErrorRespuestaGmail(
      respuesta.status,
      `Gmail respondió ${respuesta.status} (${motivo}) en ${ruta}`,
    );
  }
}

/** Abre la conversación en Gmail web, en la cuenta correcta si hay varias abiertas. */
function enlaceAConversacion(email: string, hiloId: string): string {
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(email)}#all/${hiloId}`;
}

/** Error HTTP de Gmail que no se arregla reconectando; guarda el código. */
class ErrorRespuestaGmail extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorRespuestaGmail";
  }
}

/** Lee el motivo que Google pone en el cuerpo de un error, si lo hay. */
async function motivoDelError(respuesta: Response): Promise<string> {
  try {
    const cuerpo = (await respuesta.json()) as {
      error?: { errors?: { reason?: string }[]; status?: string };
    };
    return cuerpo.error?.errors?.[0]?.reason ?? cuerpo.error?.status ?? "desconocido";
  } catch {
    return "desconocido";
  }
}
