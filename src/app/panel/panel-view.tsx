import type { ReactNode } from "react";
import type { Texts } from "@/lib/i18n/texts";

type Props = {
  name: string;
  texts: Texts["panel"];
  /** Today's sections; the page puts each one inside a <Suspense>. */
  children?: ReactNode;
};

/** The Today page: a greeting and, below, one left-aligned reading column. */
export function PanelView({ name, texts, children }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{texts.greeting(name)}</h1>
      {children}
    </main>
  );
}
