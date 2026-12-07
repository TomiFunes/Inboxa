import type { Carpeta, Mail, MailConnector, OpcionesListado } from "./tipos";

const BANDEJA_DE_ENTRADA = "INBOX";

/**
 * Conector falso que guarda todo en memoria. Sirve para testear el núcleo
 * (clasificación, scheduler) sin Gmail ni red. Se comporta como el contrato
 * de MailConnector: si un test pasa con este, el núcleo no depende de Gmail.
 */
export class ConectorEnMemoria implements MailConnector {
  private mails: Mail[];
  private carpetas: Carpeta[] = [];
  private proximoId = 1;

  constructor(mails: Mail[] = []) {
    this.mails = mails.map((mail) => ({ ...mail, carpetas: [...mail.carpetas] }));
  }

  async listarMailsDesde(desde: Date, { limite }: OpcionesListado = {}) {
    const resultado = this.mails
      .filter(
        (mail) =>
          mail.fecha >= desde && mail.carpetas.includes(BANDEJA_DE_ENTRADA),
      )
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
    return structuredClone(
      limite === undefined ? resultado : resultado.slice(0, limite),
    );
  }

  async moverACarpeta(mailId: string, carpetaId: string) {
    const mail = this.mails.find((m) => m.id === mailId);
    if (!mail) throw new Error(`No existe el mail ${mailId}`);
    if (!this.carpetas.some((c) => c.id === carpetaId)) {
      throw new Error(`No existe la carpeta ${carpetaId}`);
    }
    mail.carpetas = [
      ...mail.carpetas.filter((c) => c !== BANDEJA_DE_ENTRADA && c !== carpetaId),
      carpetaId,
    ];
  }

  async crearCarpeta(nombre: string) {
    const existente = this.carpetas.find((c) => c.nombre === nombre);
    if (existente) return { ...existente };
    const carpeta = { id: `carpeta-${this.proximoId++}`, nombre };
    this.carpetas.push(carpeta);
    return { ...carpeta };
  }

  /** Solo para tests: ver el estado interno. */
  carpetasDe(mailId: string): string[] {
    return [...(this.mails.find((m) => m.id === mailId)?.carpetas ?? [])];
  }
}
