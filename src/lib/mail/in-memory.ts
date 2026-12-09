import type {
  Carpeta,
  Mail,
  MailConnector,
  MailParaInsertar,
  OpcionesListado,
} from "./types";

const BANDEJA_DE_ENTRADA = "INBOX";

/**
 * Conector falso que guarda todo en memoria. Sirve para testear el núcleo
 * (clasificación, scheduler) sin Gmail ni red. Se comporta como el contrato
 * de MailConnector: si un test pasa con este, el núcleo no depende de Gmail.
 */
export class ConectorEnMemoria implements MailConnector {
  private mails: Mail[];
  private listaCarpetas: Carpeta[] = [];
  private listaInsertados: (MailParaInsertar & { id: string })[] = [];
  private proximoId = 1;

  /** Si un mail no trae enlace, se le inventa uno por conversación. */
  constructor(mails: (Omit<Mail, "enlace"> & { enlace?: string })[] = []) {
    this.mails = mails.map((mail) => ({
      ...mail,
      enlace: mail.enlace ?? `https://correo.test/${mail.hiloId}`,
      carpetas: [...mail.carpetas],
    }));
  }

  async listarMailsDesde(desde: Date, { limite, incluirArchivados = false }: OpcionesListado = {}) {
    const resultado = this.mails
      .filter(
        (mail) =>
          mail.fecha >= desde &&
          (incluirArchivados || mail.carpetas.includes(BANDEJA_DE_ENTRADA)),
      )
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
    return structuredClone(
      limite === undefined ? resultado : resultado.slice(0, limite),
    );
  }

  async moverConversacionACarpeta(hiloId: string, carpetaId: string) {
    for (const mail of this.mailsDelHilo(hiloId, carpetaId)) {
      mail.carpetas = [
        ...mail.carpetas.filter((c) => c !== BANDEJA_DE_ENTRADA && c !== carpetaId),
        carpetaId,
      ];
    }
  }

  async marcarConversacionConCarpeta(hiloId: string, carpetaId: string) {
    for (const mail of this.mailsDelHilo(hiloId, carpetaId)) {
      if (!mail.carpetas.includes(carpetaId)) mail.carpetas.push(carpetaId);
    }
  }

  async asegurarCarpeta({ id, nombre }: { id: string | null; nombre: string }) {
    const porId = id === null ? undefined : this.listaCarpetas.find((c) => c.id === id);
    const mismoNombre = (c: Carpeta) =>
      c.nombre.toLocaleLowerCase() === nombre.toLocaleLowerCase();
    if (porId) {
      // Igual que Gmail: no puede haber dos carpetas con el mismo nombre.
      const otra = this.listaCarpetas.find((c) => c.id !== porId.id && mismoNombre(c));
      if (otra) return { ...otra };
      porId.nombre = nombre;
      return { ...porId };
    }
    const porNombre = this.listaCarpetas.find(mismoNombre);
    if (porNombre) return { ...porNombre };
    const carpeta = { id: `carpeta-${this.proximoId++}`, nombre };
    this.listaCarpetas.push(carpeta);
    return { ...carpeta };
  }

  async insertarEnBandeja(mail: MailParaInsertar) {
    const id = `insertado-${this.proximoId++}`;
    this.listaInsertados.push({ ...mail, id });
    // Como en Gmail: queda en la bandeja de entrada, así que el próximo
    // listado lo ve. El núcleo tiene que saber no volver a procesarlo.
    this.mails.push({
      id,
      hiloId: `hilo-${id}`,
      de: "Inboxa <yo@correo.test>",
      asunto: mail.asunto,
      fecha: new Date(),
      extracto: "",
      cuerpoTexto: mail.texto,
      carpetas: [BANDEJA_DE_ENTRADA, mail.carpetaId],
      enlace: `https://correo.test/hilo-${id}`,
    });
    return id;
  }

  /** Solo para tests: los mails que Inboxa dejó en la bandeja. */
  insertados() {
    return this.listaInsertados.map((m) => ({ ...m }));
  }

  /** Solo para tests: ver el estado interno. */
  carpetasDe(mailId: string): string[] {
    return [...(this.mails.find((m) => m.id === mailId)?.carpetas ?? [])];
  }

  /** Solo para tests: las carpetas que existen. */
  carpetas(): Carpeta[] {
    return this.listaCarpetas.map((c) => ({ ...c }));
  }

  /** Solo para tests: simula que el usuario borró la carpeta a mano. */
  borrarCarpeta(id: string) {
    this.listaCarpetas = this.listaCarpetas.filter((c) => c.id !== id);
    for (const mail of this.mails) {
      mail.carpetas = mail.carpetas.filter((c) => c !== id);
    }
  }

  private mailsDelHilo(hiloId: string, carpetaId: string): Mail[] {
    if (!this.listaCarpetas.some((c) => c.id === carpetaId)) {
      throw new Error(`No existe la carpeta ${carpetaId}`);
    }
    const mails = this.mails.filter((m) => m.hiloId === hiloId);
    if (mails.length === 0) throw new Error(`No existe la conversación ${hiloId}`);
    return mails;
  }
}
