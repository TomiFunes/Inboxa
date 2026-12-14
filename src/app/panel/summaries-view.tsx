import type { Language } from "@/lib/i18n/languages";
import type { Texts } from "@/lib/i18n/texts";
import type { SummaryContent, SummaryLine, StoredSummary } from "@/lib/summary/store";
import { shortDate, lineText, sortedParts } from "@/lib/summary/build-summary";

type SummaryTexts = Pick<Texts, "summary" | "folders">;

/**
 * The latest summary in full and, below, the previous ones collapsible.
 * `language` is the INTERFACE's: the content stores data, not sentences, so
 * it is shown in the language the user is looking at.
 */
export function SummariesView({
  summaries,
  language,
  texts,
}: {
  summaries: StoredSummary[];
  language: Language;
  texts: SummaryTexts;
}) {
  const t = texts.summary;
  if (summaries.length === 0) {
    return <p className="text-muted-foreground">{t.noSummaries}</p>;
  }
  const [latest, ...older] = summaries;
  return (
    <>
      <section aria-labelledby="summary-latest" className="flex flex-col gap-3">
        <h2 id="summary-latest" className="text-xl font-semibold tracking-tight">
          {t.latest}
        </h2>
        {/* The only "sheet" on the page: the summary is a document. */}
        <div className="rounded-[14px] border border-border bg-card px-5 py-4">
          <p className="text-sm text-muted-foreground">{shortDate(latest.date, language)}</p>
          <Sections content={latest.content} language={language} texts={texts} />
        </div>
      </section>
      {older.length > 0 && (
        <section aria-labelledby="summary-history" className="flex flex-col gap-3">
          <h2 id="summary-history" className="text-xl font-semibold tracking-tight">
            {t.history}
          </h2>
          <ul className="divide-y divide-border border-y border-border">
            {older.map((r) => (
              <li key={r.id}>
                {/* <details> opens without JavaScript. */}
                <details className="group py-3">
                  <summary className="flex cursor-pointer list-none items-baseline gap-3 [&::-webkit-details-marker]:hidden">
                    <Chevron />
                    <span className="flex-1">{shortDate(r.date, language)}</span>
                    <span className="text-sm text-muted-foreground">
                      {t.shortSummary(r.content.actionRequired.length)}
                    </span>
                  </summary>
                  <div className="pl-6">
                    <Sections content={r.content} language={language} texts={texts} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** The same sections as the summary email. */
function Sections({
  content,
  language,
  texts,
}: {
  content: SummaryContent;
  language: Language;
  texts: SummaryTexts;
}) {
  const t = texts.summary;
  // The email joins them with " · "; the panel's visual rules want commas.
  const sorted = sortedParts(content, language).join(", ");
  const nothingUrgent =
    content.actionRequired.length === 0 && content.toReply.length === 0;
  return (
    <div className="flex flex-col gap-3 pt-2">
      {nothingUrgent && <p>{t.nothingUrgent}</p>}
      <SummaryList title={t.actionRequired} lines={content.actionRequired} open={t.open} />
      <SummaryList title={t.toReply} lines={content.toReply} open={t.open} />
      {sorted && (
        <div>
          <h3 className="text-sm font-semibold">{t.sorted}</h3>
          <p>{sorted}</p>
        </div>
      )}
      <SummaryList title={t.uncertain} lines={content.uncertain} open={t.open} />
    </div>
  );
}

function SummaryList({ title, lines, open }: { title: string; lines: SummaryLine[]; open: string }) {
  if (lines.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col gap-1">
        {lines.map((l) => (
          <li key={l.mailId} className="flex items-baseline gap-2">
            <span className="flex-1">{lineText(l)}</span>
            <a
              href={l.link}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-sm text-primary underline-offset-4 hover:underline"
            >
              {open}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Points right when closed and down when open (the <details> is the "group"). */
function Chevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-3.5 shrink-0 self-center text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
    >
      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}
