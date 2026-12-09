import type { Language } from "@/lib/i18n/languages";
import type { Texts } from "@/lib/i18n/texts";
import type { SummaryContent, SummaryLine, StoredSummary } from "@/lib/summary/store";
import { shortDate, lineText, sortedText } from "@/lib/summary/build-summary";

type SummaryTexts = Pick<Texts, "summary" | "folders">;

/**
 * El último resumen completo y, debajo, los anteriores desplegables.
 * `idioma` es el de la INTERFAZ: el contenido guarda datos, no frases, así
 * que se muestra en el idioma que el usuario está mirando.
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
    return <p className="text-zinc-600 dark:text-zinc-400">{t.noSummaries}</p>;
  }
  const [latest, ...older] = summaries;
  return (
    <>
      <section aria-labelledby="summary-latest" className="w-full max-w-xl">
        <h2
          id="summary-latest"
          className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
        >
          {t.latest}
        </h2>
        <div className="rounded-xl bg-white px-4 py-3 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">{shortDate(latest.date, language)}</p>
          <Sections content={latest.content} language={language} texts={texts} />
        </div>
      </section>
      {older.length > 0 && (
        <section aria-labelledby="summary-history" className="w-full max-w-xl">
          <h2
            id="summary-history"
            className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
          >
            {t.history}
          </h2>
          <ul className="divide-y divide-black/5 rounded-xl bg-white dark:divide-white/10 dark:bg-zinc-900">
            {older.map((r) => (
              <li key={r.id}>
                {/* <details> se despliega sin JavaScript. */}
                <details className="px-4 py-3">
                  <summary className="cursor-pointer">
                    {`${shortDate(r.date, language)} · ${t.shortSummary(r.content.actionRequired.length)}`}
                  </summary>
                  <Sections content={r.content} language={language} texts={texts} />
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Las mismas secciones que el mail del resumen. */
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
  const sorted = sortedText(content, language);
  const nothingUrgent =
    content.actionRequired.length === 0 && content.toReply.length === 0;
  return (
    <div className="flex flex-col gap-3 pt-2">
      {nothingUrgent && <p>{t.nothingUrgent}</p>}
      <SummaryList title={t.actionRequired} lines={content.actionRequired} open={t.open} />
      <SummaryList title={t.toReply} lines={content.toReply} open={t.open} />
      {sorted && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {t.sorted}
          </h3>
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
      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</h3>
      <ul className="flex flex-col gap-1">
        {lines.map((l) => (
          <li key={l.mailId} className="flex items-baseline gap-2">
            <span className="flex-1">{lineText(l)}</span>
            <a
              href={l.link}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-sm text-blue-600 hover:underline dark:text-blue-400"
            >
              {open}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
