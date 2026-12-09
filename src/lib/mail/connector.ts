import "server-only";
import { gmailTokenProvider, hasGmailConnected } from "@/lib/auth/mail-tokens";
import { GmailConnector } from "./gmail/gmail-connector";
import type { MailConnector } from "./types";

/**
 * Único lugar que sabe qué proveedor de correo tiene cada usuario.
 * El núcleo pide un MailConnector y no se entera de si es Gmail u Outlook.
 *
 * Devuelve null si el usuario todavía no conectó ningún correo.
 */
export async function getMailConnector(
  userId: string,
): Promise<MailConnector | null> {
  if (await hasGmailConnected(userId)) {
    return new GmailConnector({ getToken: gmailTokenProvider(userId) });
  }
  // Fase 6: acá se suma Outlook.
  return null;
}
