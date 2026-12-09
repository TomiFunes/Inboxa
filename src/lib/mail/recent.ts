import { MailConnectionError, type Mail, type MailConnector } from "./types";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type RecentMailsResult =
  | { status: "ok"; mails: Mail[] }
  /** Access revoked or expired: fixed by reconnecting, not by retrying. */
  | { status: "reconnect" };

/** Emails from the last 24 hours (most recent first). */
export async function mailsFromLast24Hours(
  connector: MailConnector,
  { limit = 10, now = new Date() }: { limit?: number; now?: Date } = {},
): Promise<RecentMailsResult> {
  try {
    const since = new Date(now.getTime() - ONE_DAY_MS);
    return { status: "ok", mails: await connector.listMailsSince(since, { limit }) };
  } catch (error) {
    if (error instanceof MailConnectionError) {
      // The user only sees "connect again"; the real reason stays in the server
      // log so it can be diagnosed.
      console.warn("[mail] access rejected:", error.message, error.cause ?? "");
      return { status: "reconnect" };
    }
    throw error;
  }
}
