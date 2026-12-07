import { Suspense } from "react";
import { obtenerTextos } from "@/lib/idioma/servidor";
import { Esqueleto } from "./esqueleto";
import { VistaInicio } from "./vista-inicio";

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
