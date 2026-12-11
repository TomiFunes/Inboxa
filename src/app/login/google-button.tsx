"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import type { Texts } from "@/lib/i18n/texts";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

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
    <div className="flex flex-col items-start gap-3">
      <Button onClick={signIn} disabled={loading}>
        {loading ? texts.redirecting : texts.continueWithGoogle}
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
