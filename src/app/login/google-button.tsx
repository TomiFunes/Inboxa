"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import type { Texts } from "@/lib/i18n/texts";

export function GoogleButton({ texts }: { texts: Texts["login"] }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setLoading(true);
    setError(null);
    // Better Auth redirects the browser to Google; on the way back, to callbackURL.
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/panel",
      errorCallbackURL: "/login?error=google",
    });
    if (error) {
      setError(texts.couldNotConnect);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={signIn}
        disabled={loading}
        className="rounded-full bg-black px-6 py-3 font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
      >
        {loading ? texts.redirecting : texts.continueWithGoogle}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
