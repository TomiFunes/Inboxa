"use client";

import { useSyncExternalStore } from "react";
import { THEMES, THEME_KEY, parseTheme, type Theme } from "@/lib/theme";

type Props = {
  /** Accessible name of the group ("Theme" / "Tema"). */
  label: string;
  names: Record<Theme, string>;
};

// The choice lives in localStorage: other tabs announce changes with "storage";
// this one, with its own event.
const CHANGE = "inboxa-theme-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

function read(): Theme {
  try {
    return parseTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

function choose(theme: Theme) {
  const root = document.documentElement;
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the theme still applies until the page is closed.
  }
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  window.dispatchEvent(new Event(CHANGE));
}

/** Automatic / Light / Dark, for this device. Same look as the language selector. */
export function ThemeSelector({ label, names }: Props) {
  // On the server (prerender) the choice is unknown: automatic.
  const current = useSyncExternalStore(subscribe, read, () => "system" as const);
  return (
    <div role="group" aria-label={label} className="flex gap-1 text-sm">
      {THEMES.map((theme) => (
        <button
          key={theme}
          type="button"
          onClick={() => choose(theme)}
          aria-pressed={theme === current}
          className="rounded-lg px-2.5 py-1 text-muted-foreground transition-colors hover:bg-muted aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-primary aria-pressed:decoration-2 aria-pressed:underline-offset-4"
        >
          {names[theme]}
        </button>
      ))}
    </div>
  );
}
