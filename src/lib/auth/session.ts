import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth/auth";

// Data access layer (DAL) for the session, as Next's authentication guide
// recommends. It is the REAL check: it queries the database.
// The proxy (src/proxy.ts) only does a quick cookie check.
//
// React's cache(): if several parts of the same page ask for the session,
// the database is queried only once per request.

/** Current session, or null if nobody is signed in. */
export const getSession = cache(async () => {
  return getAuth().api.getSession({ headers: await headers() });
});

/**
 * Current session; if there is none, redirects to /login.
 * Always call it before reading or changing a user's data.
 */
export const verifySession = cache(async () => {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
});
