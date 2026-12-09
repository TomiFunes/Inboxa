"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { GMAIL_SCOPE } from "@/lib/auth/scopes";

export function ConnectGmailButton({
  text,
  redirecting,
  couldNotConnect,
}: {
  text: string;
  redirecting: string;
  couldNotConnect: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    setLoading(true);
    setError(null);
    // Asks for the Gmail permission on the SAME Google account used to sign in
    // (incremental authorization). Google shows what Inboxa will be able to do.
    const { error } = await authClient.linkSocial({
      provider: "google",
      scopes: [GMAIL_SCOPE],
      callbackURL: "/panel",
      errorCallbackURL: "/panel?error=gmail",
    });
    if (error) {
      setError(couldNotConnect);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={connect}
        disabled={loading}
        className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {loading ? redirecting : text}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
