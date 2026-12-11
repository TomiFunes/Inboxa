import { changeLanguage } from "@/lib/i18n/actions";
import { getLanguage, getTexts } from "@/lib/i18n/server";
import { LanguageSelector } from "./language-selector";

/** The language selector, with the visitor's language. Reads the cookie: render it inside <Suspense>. */
export async function LanguageSwitch() {
  const [language, texts] = await Promise.all([getLanguage(), getTexts()]);
  return (
    <LanguageSelector
      current={language}
      label={texts.selector.label}
      names={texts.selector.names}
      action={changeLanguage}
    />
  );
}
