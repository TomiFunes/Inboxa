import Link from "next/link";
import type { Texts } from "@/lib/i18n/texts";

export function HomeView({ texts }: { texts: Texts["home"] }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-50 px-6 font-sans dark:bg-black">
      <h1 className="text-4xl font-semibold tracking-tight text-black dark:text-zinc-50">
        {"Inboxa" /* the brand is not translated */}
      </h1>
      <p className="max-w-md text-center text-lg text-zinc-600 dark:text-zinc-400">
        {texts.tagline}
      </p>
      <Link
        href="/login"
        className="rounded-full bg-black px-6 py-3 font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {texts.signIn}
      </Link>
    </main>
  );
}
