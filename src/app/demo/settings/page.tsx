import { Suspense } from "react";
import { io } from "next/cache";
import { demoNow } from "@/lib/demo/data";
import { getCookieLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { Skeleton } from "../../skeleton";
import { DemoSettings } from "../demo-views";

// Reads the language cookie: inside <Suspense>. Saving answers that nothing is saved.
export default function DemoSettingsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const texts = textsFor(await getCookieLanguage());
  // The demo has no database call to mark the request as dynamic: io() does,
  // so the clock below is read per request, not frozen in the prerendered shell.
  await io();
  return <DemoSettings texts={texts} now={demoNow(new Date())} />;
}
