import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/auth/sesion";
import { AvisoErrorLogin, VistaLogin } from "./vista-login";

// Con Cache Components, lo que lee la request (sesión, searchParams) va
// dentro de <Suspense>: el resto de la página se pre-genera y sale al toque.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <VistaLogin>
      <Suspense fallback={null}>
        <EstadoDelLogin searchParams={searchParams} />
      </Suspense>
    </VistaLogin>
  );
}

async function EstadoDelLogin({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  // Consulta la base (no solo la cookie): si la sesión venció, te quedás
  // acá en vez de rebotar entre /login y /panel.
  if (await obtenerSesion()) {
    redirect("/panel");
  }
  const { error } = await searchParams;
  return error ? <AvisoErrorLogin /> : null;
}
