import type { ReactNode } from "react";

/** The Settings page: its title and, below, one section per group of settings. */
export function SettingsView({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-10">
      <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      {children}
    </main>
  );
}
