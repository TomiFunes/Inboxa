import Link from "next/link";
import type { Texts } from "@/lib/i18n/texts";
import { buttonVariants } from "@/components/ui/button";
import { MorningTrack } from "./morning-track";

/** The landing page: the promise, how it works in one sentence, and a sample morning. */
export function HomeView({ texts, trackStart }: { texts: Texts["home"]; trackStart: string }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <h1 className="max-w-[18ch] text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
        {texts.headline}
      </h1>
      <p className="max-w-[60ch] text-lg text-muted-foreground">{texts.explainer}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/login" className={buttonVariants()}>
          {texts.signIn}
        </Link>
        {/* No sign-in needed: the panel with sample data. */}
        <Link href="/demo" className={buttonVariants({ variant: "secondary" })}>
          {texts.seeDemo}
        </Link>
      </div>
      {/* A sample morning: the same line the panel draws with each user's own times. */}
      <div className="mt-4 max-w-xl">
        <MorningTrack runMinutes={510} startMinutes={540} state="done" startLabel={trackStart} />
      </div>
    </main>
  );
}
