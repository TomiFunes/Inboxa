// Google permissions Inboxa asks for besides the login.
// No "server-only": the button (browser) and the server both use it.

/**
 * Read, label and move emails. It does not allow sending or deleting for good:
 * it is the smallest permission that is enough to classify the mail.
 */
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.modify";

/** Does the stored permission list (separated by commas or spaces) include Gmail? */
export function includesGmailScope(scope: string | null | undefined): boolean {
  return (scope ?? "").split(/[\s,]+/).includes(GMAIL_SCOPE);
}
