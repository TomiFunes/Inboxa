import type { ReactNode } from "react";
import type { Texts } from "@/lib/i18n/texts";
import { GoogleButton } from "./google-button";

/** Notice shown when Google returned an error after login. */
export function LoginErrorNotice({ text }: { text: string }) {
  return (
    <p role="alert" className="text-sm text-red-600">
      {text}
    </p>
  );
}

/**
 * The /login screen. `children` is the error notice, if there is one.
 */
export function LoginView({
  texts,
  children,
}: {
  texts: Texts["login"];
  children?: ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 font-sans dark:bg-black">
      <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
        {texts.title}
      </h1>
      <p className="max-w-sm text-center text-zinc-600 dark:text-zinc-400">
        {texts.subtitle}
      </p>
      {children}
      <GoogleButton texts={texts} />
    </main>
  );
}
