import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { changeLanguage } from "@/lib/i18n/actions";
import { getLanguage, getTexts } from "@/lib/i18n/server";
import { LanguageSelector } from "./language-selector";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col">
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
