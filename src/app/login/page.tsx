import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/auth/session";
import { obtenerTextos } from "@/lib/i18n/server";
import { Esqueleto } from "../skeleton";
import { AvisoErrorLogin, VistaLogin } from "./login-view";

// Con Cache Components, lo que lee la request (sesión, idioma, searchParams)
// va dentro de <Suspense>; mientras tanto se ve el esqueleto, sin palabras.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  // Consulta la base (no solo la cookie): si la sesión venció, te quedás
  // acá en vez de rebotar entre /login y /panel.
  if (await obtenerSesion()) {
    redirect("/panel");
  }
  const [{ error }, textos] = await Promise.all([searchParams, obtenerTextos()]);
  return (
    <VistaLogin textos={textos.login}>
      {error ? <AvisoErrorLogin texto={textos.login.errorGoogle} /> : null}
    </VistaLogin>
  );
}
