import type { ReactNode } from "react";
import type { Texts } from "@/lib/i18n/texts";
import { Notice } from "@/components/ui/notice";
import { GoogleButton } from "./google-button";

/** Notice shown when Google returned an error after login. */
export function LoginErrorNotice({ text }: { text: string }) {
  return <Notice tone="error">{text}</Notice>;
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
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">{texts.title}</h1>
        <p className="text-muted-foreground">{texts.subtitle}</p>
      </div>
      {children}
      <GoogleButton texts={texts} />
    </main>
  );
}
