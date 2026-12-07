import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { cambiarIdioma } from "@/lib/idioma/acciones";
import { obtenerIdioma, obtenerTextos } from "@/lib/idioma/servidor";
import { SelectorIdioma } from "./selector-idioma";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Se pre-genera: no puede saber el idioma de cada visitante. "Inboxa" es la
// marca (no se traduce) y la descripción, que leen buscadores y vistas
// previas de enlaces, va en inglés.
export const metadata: Metadata = {
  title: "Inboxa",
  description:
    "AI email assistant that sorts and summarizes your inbox before your workday starts.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // lang="en" es el valor pre-generado; el selector lo corrige en el
    // navegador según el idioma elegido (ver selector-idioma.tsx).
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col">
        <div className="absolute right-4 top-4">
          {/* Lee la cookie: va en Suspense para no volver dinámica toda la app. */}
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
  const [idioma, textos] = await Promise.all([obtenerIdioma(), obtenerTextos()]);
  return (
    <SelectorIdioma
      actual={idioma}
      etiqueta={textos.selector.etiqueta}
      nombres={textos.selector.nombres}
      accion={cambiarIdioma}
    />
  );
}
