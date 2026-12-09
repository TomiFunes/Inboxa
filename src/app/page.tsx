import { Suspense } from "react";
import { obtenerTextos } from "@/lib/i18n/server";
import { Esqueleto } from "./skeleton";
import { VistaInicio } from "./home-view";

// El texto depende del idioma (cookie): va dentro de <Suspense>.
export default function Home() {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Inicio />
    </Suspense>
  );
}

async function Inicio() {
  const textos = await obtenerTextos();
  return <VistaInicio textos={textos.inicio} />;
}
