import { Suspense } from "react";
import { io } from "next/cache";
import { demoNow } from "@/lib/demo/data";
import { getCookieLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { Skeleton } from "../skeleton";
import { DemoToday } from "./demo-views";

// Reads the language cookie: inside <Suspense>. No session: sample data only.
export default function DemoTodayPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const language = await getCookieLanguage();
  // The demo has no database call to mark the request as dynamic: io() does,
  // so the clock below is read per request, not frozen in the prerendered shell.
  await io();
  return <DemoToday language={language} texts={textsFor(language)} now={demoNow(new Date())} />;
}
