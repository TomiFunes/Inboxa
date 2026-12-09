import { Suspense } from "react";
import { getTexts } from "@/lib/i18n/server";
import { Skeleton } from "./skeleton";
import { HomeView } from "./home-view";

// El texto depende del idioma (cookie): va dentro de <Suspense>.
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
