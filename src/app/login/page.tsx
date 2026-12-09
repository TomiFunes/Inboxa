import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getTexts } from "@/lib/i18n/server";
import { Skeleton } from "../skeleton";
import { LoginErrorNotice, LoginView } from "./login-view";

// Con Cache Components, lo que lee la request (sesión, idioma, searchParams)
// va dentro de <Suspense>; mientras tanto se ve el esqueleto, sin palabras.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  // Consulta la base (no solo la cookie): si la sesión venció, te quedás
  // acá en vez de rebotar entre /login y /panel.
  if (await getSession()) {
    redirect("/panel");
  }
  const [{ error }, texts] = await Promise.all([searchParams, getTexts()]);
  return (
    <LoginView texts={texts.login}>
      {error ? <LoginErrorNotice text={texts.login.googleError} /> : null}
    </LoginView>
  );
}
