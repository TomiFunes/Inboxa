"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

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
    // Borra la sesión en la base y la cookie del navegador.
    await authClient.signOut();
    router.replace("/login");
    // Descarta lo que Next tenga en caché de páginas de la sesión anterior.
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={signingOut}
      className="rounded-full border border-black/10 px-5 py-2 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-60 dark:border-white/20 dark:hover:bg-white/10"
    >
      {signingOut ? signingOutText : text}
    </button>
  );
}
