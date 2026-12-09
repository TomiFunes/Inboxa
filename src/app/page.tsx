import { Suspense } from "react";
import { getTexts } from "@/lib/i18n/server";
import { Skeleton } from "./skeleton";
import { HomeView } from "./home-view";

// The text depends on the language (cookie): it goes inside <Suspense>.
export default function Home() {
  return (
    <Suspense fallback={<Skeleton />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const texts = await getTexts();
  return <HomeView texts={texts.home} />;
}
