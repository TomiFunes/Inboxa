import { Suspense } from "react";
import { verifySession } from "@/lib/auth/session";
import { groupByDay, parseHistoryFilter } from "@/lib/history/group";
import { historyPage } from "@/lib/history/queries";
import { getLanguage, getTexts } from "@/lib/i18n/server";
import { FOLDER_KEYS } from "@/lib/processing/folders";
import { Skeleton } from "../../skeleton";
import { HistoryView } from "./history-view";

// Reads the session, the language and the query string: everything goes inside <Suspense>.
export default function HistoryPage({ searchParams }: PageProps<"/panel/history">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <History searchParams={searchParams} />
    </Suspense>
  );
}

const single = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

async function History({ searchParams }: Pick<PageProps<"/panel/history">, "searchParams">) {
  // Real check against the database: without a valid session, it redirects.
  const { user } = await verifySession();
  const params = await searchParams;
  const filter = parseHistoryFilter(single(params.folder));
  const [texts, language, page] = await Promise.all([
    getTexts(),
    getLanguage(),
    historyPage(user.id, { filter, before: single(params.before) ?? null, now: new Date() }),
  ]);
  return (
    <HistoryView
      days={groupByDay(page.entries, user.timeZone)}
      filter={filter}
      nextCursor={page.nextCursor}
      folders={[...FOLDER_KEYS]}
      language={language}
      texts={texts}
    />
  );
}
