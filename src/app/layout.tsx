import type { Metadata } from "next";
import { Suspense } from "react";
import { Schibsted_Grotesk } from "next/font/google";
import { changeLanguage } from "@/lib/i18n/actions";
import { getLanguage, getTexts } from "@/lib/i18n/server";
import { LanguageSelector } from "./language-selector";
import "./globals.css";

// One family for everything: designed for a news group, it suits a morning
// briefing (see the Phase 5a design doc). globals.css maps it to font-sans.
const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

// Prerendered: it cannot know each visitor's language. "Inboxa" is the
// brand (not translated) and the description, read by search engines and link
// previews, is in English.
export const metadata: Metadata = {
  title: "Inboxa",
  description:
    "AI email assistant that sorts and summarizes your inbox before your workday starts.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // lang="en" is the prerendered value; the selector fixes it in the
    // browser to the chosen language (see language-selector.tsx).
    <html
      lang="en"
      className={`${schibsted.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-full flex-col bg-background font-sans text-foreground">
        <div className="absolute right-4 top-4">
          {/* Reads the cookie: it goes in Suspense so the whole app does not become dynamic. */}
          <Suspense fallback={null}>
            <Selector />
          </Suspense>
        </div>
        {children}
      </body>
    </html>
  );
}

async function Selector() {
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
