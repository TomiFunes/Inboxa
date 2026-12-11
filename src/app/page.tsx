import { Suspense } from "react";
import { getTexts } from "@/lib/i18n/server";
import { SiteHeader } from "./site-header";
import { Skeleton } from "./skeleton";
import { HomeView } from "./home-view";

// The text depends on the language (cookie): it goes inside <Suspense>.
export default function Home() {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<Skeleton />}>
        <HomeContent />
      </Suspense>
    </>
  );
}

async function HomeContent() {
  const texts = await getTexts();
  return <HomeView texts={texts.home} trackStart={texts.runStatus.trackStart} />;
}
