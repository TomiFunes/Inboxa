import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getTexts } from "@/lib/i18n/server";
import { SiteHeader } from "../site-header";
import { Skeleton } from "../skeleton";
import { LoginErrorNotice, LoginView } from "./login-view";

// With Cache Components, whatever reads the request (session, language, searchParams)
// goes inside <Suspense>; meanwhile the skeleton shows, with no words.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<Skeleton />}>
        <Login searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  // Queries the database (not just the cookie): if the session expired, you stay
  // here instead of bouncing between /login and /panel.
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
