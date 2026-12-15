import type { Mail } from "@/lib/mail/types";
import { dateLocale, type Language } from "@/lib/i18n/languages";
import type { Texts } from "@/lib/i18n/texts";
import { isValidTimeZone } from "@/lib/schedule/clock";
import { Notice } from "@/components/ui/notice";
import { ConnectGmailButton } from "./connect-gmail-button";

/**
 * "Ana Pérez <ana@empresa.com>" → "Ana Pérez"; with no name, the email;
 * with nothing, `unknownText` (already translated).
 */
export function displaySender(from: string, unknownText: string): string {
  const withName = /^\s*"?([^"<]+?)"?\s*<[^>]+>\s*$/.exec(from);
  if (withName) return withName[1];
  return from.replace(/[<>]/g, "").trim() || unknownText;
}

/** No Gmail connected (or access revoked): invites to connect it. */
export function ConnectGmail({
  reason = "new",
  texts,
}: {
  reason?: "new" | "reconnect" | "error";
  texts: Texts;
}) {
  const { mail, login } = texts;
  const messages = {
    new: mail.connectNotice,
    reconnect: mail.reconnectNotice,
    error: mail.errorNotice,
  };
  return (
    <section className="flex max-w-xl flex-col items-start gap-4">
      {reason === "new" ? (
        <p className="text-lg">{messages.new}</p>
      ) : (
        <Notice tone="error" className="text-base">
          {messages[reason]}
        </Notice>
      )}
      <ConnectGmailButton
        text={reason === "new" ? mail.connectGmail : mail.reconnectGmail}
        redirecting={login.redirecting}
        couldNotConnect={login.couldNotConnect}
      />
      {reason === "reconnect" && <p className="text-sm text-muted-foreground">{mail.reconnectWhy}</p>}
      <p className="text-sm text-muted-foreground">{mail.permissions}</p>
    </section>
  );
}

/** Latest emails in the inbox. */
export function MailList({
  mails,
  timeZone,
  language,
  texts,
}: {
  mails: Mail[];
  timeZone: string;
  language: Language;
  texts: Texts["mail"];
}) {
  if (mails.length === 0) {
    return <p className="text-muted-foreground">{texts.noMails}</p>;
  }
  const time = new Intl.DateTimeFormat(dateLocale(language), {
    // A zone Intl rejects (stored before validation) falls back to the server's
    // instead of breaking the page.
    timeZone: isValidTimeZone(timeZone) ? timeZone : undefined,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold tracking-tight">{texts.latestMails}</h2>
      <ul className="divide-y divide-border border-y border-border">
        {mails.map((mail) => (
          <li key={mail.id} className="flex items-baseline gap-3 py-2.5">
            <span className="w-32 shrink-0 truncate font-medium sm:w-44">
              {displaySender(mail.from, texts.unknownSender)}
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{mail.subject}</span>
            <time
              dateTime={mail.date.toISOString()}
              className="shrink-0 text-sm tabular-nums text-muted-foreground"
            >
              {time.format(mail.date)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
