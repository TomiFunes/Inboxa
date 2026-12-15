import { getTexts } from "@/lib/i18n/server";
import { ThemeSelector } from "./theme-selector";

/** The theme selector with its texts in the visitor's language. Reads the cookie: render it inside <Suspense>. */
export async function ThemeSwitch() {
  const texts = await getTexts();
  return <ThemeSelector label={texts.theme.label} names={texts.theme.names} />;
}
