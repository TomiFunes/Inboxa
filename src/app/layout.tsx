import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { themeScript } from "@/lib/theme";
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
    // lang="en" is the prerendered value; the language selector (in each
    // header) fixes it in the browser to the chosen language.
    // suppressHydrationWarning: the theme script may add data-theme before React loads.
    <html
      lang="en"
      className={`${schibsted.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Before the first paint, so a chosen theme never flashes the other one. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}

