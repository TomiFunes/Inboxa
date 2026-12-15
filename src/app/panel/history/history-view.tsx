import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import type { HistoryFilter } from "@/lib/history/group";
import { outcomeOf } from "@/lib/history/group";
import type { HistoryEntry } from "@/lib/history/queries";
import { dateLocale, type Language } from "@/lib/i18n/languages";
import type { Texts } from "@/lib/i18n/texts";
import type { FolderKey } from "@/lib/processing/folders";
import { cn } from "@/lib/utils";
import { senderName } from "@/lib/summary/content";

type HistoryTexts = Pick<Texts, "history" | "folders">;

/** "Monday, December 14": the day as the user reads it (the date is already local). */
function dayHeading(date: string, language: Language): string {
  return new Intl.DateTimeFormat(dateLocale(language), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/**
 * What Inboxa did with each email, by day. The filter is a plain GET form and
 * "Show more" a link: the page works without JavaScript.
 */
export function HistoryView({
  days,
  filter,
  nextCursor,
  folders,
  language,
  texts,
  basePath = "/panel",
}: {
  days: { date: string; entries: HistoryEntry[] }[];
  filter: HistoryFilter;
  nextCursor: string | null;
  folders: FolderKey[];
  language: Language;
  texts: HistoryTexts;
  basePath?: string;
}) {
  const t = texts.history;
  const more = new URLSearchParams();
  if (nextCursor) more.set("before", nextCursor);
  if (filter) more.set("folder", filter);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
        <p className="text-muted-foreground">{t.description}</p>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.filterLabel}
          <Select name="folder" defaultValue={filter ?? ""} className="min-w-56">
            <option value="">{t.allFolders}</option>
            {folders.map((key) => (
              <option key={key} value={key}>
                {texts.folders[key]}
              </option>
            ))}
            <option value="none">{t.noFolder}</option>
          </Select>
        </label>
        <Button type="submit" variant="secondary">
          {t.filter}
        </Button>
      </form>

      {days.length === 0 ? (
        <p className="text-muted-foreground">{t.empty}</p>
      ) : (
        days.map((day) => (
          <section key={day.date} aria-labelledby={`day-${day.date}`} className="flex flex-col gap-2">
            <h2 id={`day-${day.date}`} className="text-lg font-semibold tracking-tight first-letter:uppercase">
              {dayHeading(day.date, language)}
            </h2>
            <ul className="divide-y divide-border border-y border-border">
              {day.entries.map((entry) => (
                <Row key={entry.id} entry={entry} texts={texts} />
              ))}
            </ul>
          </section>
        ))
      )}

      {nextCursor && (
        <Link
          href={`${basePath}/history?${more.toString()}`}
          className={cn(buttonVariants({ variant: "secondary" }), "self-start")}
        >
          {t.showMore}
        </Link>
      )}
    </main>
  );
}

function Row({ entry, texts }: { entry: HistoryEntry; texts: HistoryTexts }) {
  const t = texts.history;
  return (
    <li className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:gap-x-6">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium">{senderName(entry.sender)}</span>
        <span className="truncate">{entry.subject}</span>
        {entry.ask && (
          <span className="text-sm text-muted-foreground">{t.asks(entry.ask, entry.deadline)}</span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 text-sm sm:items-end sm:text-right">
        <span className="font-medium">{entry.folder ? texts.folders[entry.folder] : t.noFolder}</span>
        <span className="text-muted-foreground">{t.outcome[outcomeOf(entry)]}</span>
        <span className="text-muted-foreground">
          {entry.confidence === "high" ? t.confidence.sure : t.confidence.unsure}
        </span>
        {entry.link && (
          <a
            href={entry.link}
            target="_blank"
            rel="noreferrer"
            aria-label={t.openEmailLabel(entry.subject)}
            className="text-primary underline-offset-4 hover:underline"
          >
            {t.openEmail}
          </a>
        )}
      </div>
    </li>
  );
}
