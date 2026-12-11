"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";

export function SignOutButton({
  text,
  signingOutText,
}: {
  text: string;
  signingOutText: string;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    // Deletes the session in the database and the browser cookie.
    await authClient.signOut();
    router.replace("/login");
    // Drops whatever Next has cached from the previous session's pages.
    router.refresh();
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleSignOut} disabled={signingOut}>
      {signingOut ? signingOutText : text}
    </Button>
  );
}
