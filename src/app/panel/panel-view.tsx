import type { ReactNode } from "react";
import type { Texts } from "@/lib/i18n/texts";
import { SignOutButton } from "./sign-out-button";

type Props = {
  name: string;
  workStartTime: string;
  texts: Texts["panel"];
  /** Sección del correo; la página la pone dentro de un <Suspense>. */
  children?: ReactNode;
};

export function PanelView({ name, workStartTime, texts, children }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 py-12 font-sans dark:bg-black">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          {texts.greeting(name)}
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">{texts.summaryReady(workStartTime)}</p>
      </div>
      {children}
      <SignOutButton text={texts.signOut} signingOutText={texts.signingOut} />
    </main>
  );
}
