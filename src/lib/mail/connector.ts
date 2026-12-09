import "server-only";
import { gmailTokenProvider, hasGmailConnected } from "@/lib/auth/mail-tokens";
import { GmailConnector } from "./gmail/gmail-connector";
import type { MailConnector } from "./types";

/**
 * The only place that knows which mail provider each user has.
 * The core asks for a MailConnector and never learns whether it is Gmail or Outlook.
 *
 * Returns null if the user has not connected any mail yet.
 */
export async function getMailConnector(
  userId: string,
): Promise<MailConnector | null> {
  if (await hasGmailConnected(userId)) {
    return new GmailConnector({ getToken: gmailTokenProvider(userId) });
  }
  // Phase 6: Outlook gets added here.
  return null;
}
