import { getTexts } from "@/lib/i18n/server";
import { ThemeToggle } from "./theme-toggle";

/** The moon / sun button with its name in the visitor's language. Reads the cookie: render it inside <Suspense>. */
export async function ThemeSwitch() {
  const texts = await getTexts();
  return <ThemeToggle label={texts.theme.label} />;
}
