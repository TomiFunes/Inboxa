import "server-only";
import { proveedorDeTokenGmail, tieneGmailConectado } from "@/lib/auth/tokens-correo";
import { GmailConnector } from "./gmail/gmail-connector";
import type { MailConnector } from "./tipos";

/**
 * Único lugar que sabe qué proveedor de correo tiene cada usuario.
 * El núcleo pide un MailConnector y no se entera de si es Gmail u Outlook.
 *
 * Devuelve null si el usuario todavía no conectó ningún correo.
 */
export async function obtenerConectorDeCorreo(
  usuarioId: string,
): Promise<MailConnector | null> {
  if (await tieneGmailConectado(usuarioId)) {
    return new GmailConnector({ obtenerToken: proveedorDeTokenGmail(usuarioId) });
  }
  // Fase 6: acá se suma Outlook.
  return null;
}
