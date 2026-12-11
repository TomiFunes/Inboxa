"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { GMAIL_SCOPE } from "@/lib/auth/scopes";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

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
    <div className="flex flex-col items-start gap-2">
      <Button onClick={connect} disabled={loading}>
        {loading ? redirecting : text}
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
