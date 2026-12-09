import { MailConnectionError, type Mail, type MailConnector } from "./types";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type RecentMailsResult =
  | { status: "ok"; mails: Mail[] }
  /** Acceso revocado o vencido: se resuelve reconectando, no reintentando. */
  | { status: "reconectar" };

/** Mails de las últimas 24 horas (los más recientes primero). */
export async function mailsFromLast24Hours(
  connector: MailConnector,
  { limit = 10, now = new Date() }: { limit?: number; now?: Date } = {},
): Promise<RecentMailsResult> {
  try {
    const since = new Date(now.getTime() - ONE_DAY_MS);
    return { status: "ok", mails: await connector.listMailsSince(since, { limit }) };
  } catch (error) {
    if (error instanceof MailConnectionError) {
      // El usuario solo ve "volvé a conectar"; el motivo real queda en el log
      // del servidor para poder diagnosticarlo.
      console.warn("[correo] acceso rechazado:", error.message, error.cause ?? "");
      return { status: "reconectar" };
    }
    throw error;
  }
}
