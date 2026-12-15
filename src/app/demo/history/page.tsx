import { Suspense } from "react";
import { io } from "next/cache";
import { demoNow } from "@/lib/demo/data";
import { parseHistoryFilter } from "@/lib/history/group";
import { getCookieLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { Skeleton } from "../../skeleton";
import { DemoHistory } from "../demo-views";

// Reads the language cookie and the query string: inside <Suspense>.
export default function DemoHistoryPage({ searchParams }: PageProps<"/demo/history">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <History searchParams={searchParams} />
    </Suspense>
  );
}

async function History({ searchParams }: Pick<PageProps<"/demo/history">, "searchParams">) {
  const [params, language] = await Promise.all([searchParams, getCookieLanguage()]);
  // The demo has no database call to mark the request as dynamic: io() does,
  // so the clock below is read per request, not frozen in the prerendered shell.
  await io();
  const folder = Array.isArray(params.folder) ? params.folder[0] : params.folder;
  return (
    <DemoHistory
      language={language}
      texts={textsFor(language)}
      now={demoNow(new Date())}
      filter={parseHistoryFilter(folder)}
    />
  );
}
