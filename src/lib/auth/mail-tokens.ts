import "server-only";
import { getAuth } from "@/lib/auth/auth";
import { includesGmailScope } from "@/lib/auth/scopes";
import { MailConnectionError } from "@/lib/mail/types";
import { getDb } from "@/lib/db";

/** Renew the token a little before it expires, so it is not used right at the limit. */
const MARGIN_MS = 60_000;

async function googleAccount(userId: string) {
  return getDb().account.findFirst({
    where: { userId: userId, providerId: "google" },
    select: { id: true, scope: true },
  });
}

/** Did the user authorize Inboxa to read their Gmail? */
export async function hasGmailConnected(userId: string): Promise<boolean> {
  return includesGmailScope((await googleAccount(userId))?.scope);
}

/**
 * Returns a function that hands out a valid Gmail access token for the
 * user. It is what GmailConnector receives as `getToken`.
 *
 * Keeps the token in memory while it is valid: that way, listing 10 emails does
 * not query the database (and decrypt the token) 11 times. When it is about to
 * expire, Better Auth renews it with the refresh token and saves the new one, encrypted.
 */
export function gmailTokenProvider(userId: string): () => Promise<string> {
  let token: string | undefined;
  let expiresAtMs = 0;

  return async () => {
    if (token && Date.now() < expiresAtMs - MARGIN_MS) return token;

    const account = await googleAccount(userId);
    if (!account || !includesGmailScope(account.scope)) {
      throw new MailConnectionError("The user has not connected their Gmail.");
    }
    try {
      const response = await getAuth().api.getAccessToken({
        body: { accountId: account.id, userId: userId },
      });
      token = response.accessToken;
      // If Google does not report an expiry, we use it only once.
      expiresAtMs = response.accessTokenExpiresAt?.getTime() ?? 0;
      return token;
    } catch (error) {
      // Typically: the user revoked access from their Google account.
      throw new MailConnectionError(
        "Could not renew access to Gmail. It has to be connected again.",
        { cause: error },
      );
    }
  };
}
