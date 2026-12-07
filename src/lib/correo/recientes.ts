import { ErrorDeConexionCorreo, type Mail, type MailConnector } from "./tipos";

const UN_DIA_MS = 24 * 60 * 60 * 1000;

export type ResultadoRecientes =
  | { estado: "ok"; mails: Mail[] }
  /** Acceso revocado o vencido: se resuelve reconectando, no reintentando. */
  | { estado: "reconectar" };

/** Mails de las últimas 24 horas (los más recientes primero). */
export async function mailsDeLasUltimas24Horas(
  conector: MailConnector,
  { limite = 10, ahora = new Date() }: { limite?: number; ahora?: Date } = {},
): Promise<ResultadoRecientes> {
  try {
    const desde = new Date(ahora.getTime() - UN_DIA_MS);
    return { estado: "ok", mails: await conector.listarMailsDesde(desde, { limite }) };
  } catch (error) {
    if (error instanceof ErrorDeConexionCorreo) {
      // El usuario solo ve "volvé a conectar"; el motivo real queda en el log
      // del servidor para poder diagnosticarlo.
      console.warn("[correo] acceso rechazado:", error.message, error.cause ?? "");
      return { estado: "reconectar" };
    }
    throw error;
  }
}
