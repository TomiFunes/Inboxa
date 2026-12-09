import "server-only";
import { getAuth } from "@/lib/auth/auth";
import { includesGmailScope } from "@/lib/auth/scopes";
import { MailConnectionError } from "@/lib/mail/types";
import { getDb } from "@/lib/db";

/** Renovar el token un poco antes de que venza, para no usarlo justo al límite. */
const MARGIN_MS = 60_000;

async function googleAccount(userId: string) {
  return getDb().account.findFirst({
    where: { userId: userId, providerId: "google" },
    select: { id: true, scope: true },
  });
}

/** ¿El usuario autorizó a Inboxa a leer su Gmail? */
export async function hasGmailConnected(userId: string): Promise<boolean> {
  return includesGmailScope((await googleAccount(userId))?.scope);
}

/**
 * Devuelve una función que entrega un access token de Gmail vigente para el
 * usuario. Es lo que recibe GmailConnector como `obtenerToken`.
 *
 * Guarda el token en memoria mientras sigue vigente: así, listar 10 mails no
 * consulta la base (y descifra el token) 11 veces. Cuando está por vencer,
 * Better Auth lo renueva con el refresh token y guarda el nuevo, cifrado.
 */
export function gmailTokenProvider(userId: string): () => Promise<string> {
  let token: string | undefined;
  let expiresAtMs = 0;

  return async () => {
    if (token && Date.now() < expiresAtMs - MARGIN_MS) return token;

    const account = await googleAccount(userId);
    if (!account || !includesGmailScope(account.scope)) {
      throw new MailConnectionError("El usuario no conectó su Gmail.");
    }
    try {
      const response = await getAuth().api.getAccessToken({
        body: { accountId: account.id, userId: userId },
      });
      token = response.accessToken;
      // Si Google no informa vencimiento, lo usamos una sola vez.
      expiresAtMs = response.accessTokenExpiresAt?.getTime() ?? 0;
      return token;
    } catch (error) {
      // Típicamente: el usuario revocó el acceso desde su cuenta de Google.
      throw new MailConnectionError(
        "No se pudo renovar el acceso a Gmail. Hay que volver a conectarlo.",
        { cause: error },
      );
    }
  };
}
