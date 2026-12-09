import type { Mail } from "@/lib/mail/types";
import { dateLocale, type Language } from "@/lib/i18n/languages";
import type { Texts } from "@/lib/i18n/texts";
import { ConnectGmailButton } from "./connect-gmail-button";

/**
 * "Ana Pérez <ana@empresa.com>" → "Ana Pérez"; si no hay nombre, el email;
 * si no hay nada, `desconocido` (ya traducido).
 */
export function displaySender(from: string, unknownText: string): string {
  const withName = /^\s*"?([^"<]+?)"?\s*<[^>]+>\s*$/.exec(from);
  if (withName) return withName[1];
  return from.replace(/[<>]/g, "").trim() || unknownText;
}

/** Sin Gmail conectado (o con el acceso revocado): invita a conectarlo. */
export function ConnectGmail({
  reason = "nuevo",
  texts,
}: {
  reason?: "nuevo" | "reconectar" | "error";
  texts: Texts;
}) {
  const { mail, login } = texts;
  const messages = {
    nuevo: mail.connectNotice,
    reconectar: mail.reconnectNotice,
    error: mail.errorNotice,
  };
  return (
    <section className="flex max-w-md flex-col items-center gap-3 text-center">
      <p
        role={reason === "nuevo" ? undefined : "alert"}
        className={reason === "nuevo" ? "text-zinc-600 dark:text-zinc-400" : "text-sm text-red-600"}
      >
        {messages[reason]}
      </p>
      <ConnectGmailButton
        text={reason === "nuevo" ? mail.connectGmail : mail.reconnectGmail}
        redirecting={login.redirecting}
        couldNotConnect={login.couldNotConnect}
      />
      <p className="text-xs text-zinc-500">{mail.permissions}</p>
    </section>
  );
}

/** Últimos mails de la bandeja de entrada. */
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
    return <p className="text-zinc-600 dark:text-zinc-400">{texts.noMails}</p>;
  }
  const time = new Intl.DateTimeFormat(dateLocale(language), {
    timeZone: timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <section className="w-full max-w-xl">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
        {texts.latestMails}
      </h2>
      <ul className="divide-y divide-black/5 rounded-xl bg-white dark:divide-white/10 dark:bg-zinc-900">
        {mails.map((mail) => (
          <li key={mail.id} className="flex items-baseline gap-3 px-4 py-3">
            <span className="w-40 shrink-0 truncate font-medium">
              {displaySender(mail.from, texts.unknownSender)}
            </span>
            <span className="flex-1 truncate text-zinc-700 dark:text-zinc-300">
              {mail.subject}
            </span>
            <time
              dateTime={mail.date.toISOString()}
              className="shrink-0 text-xs text-zinc-500"
            >
              {time.format(mail.date)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
