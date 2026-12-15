"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY, parseTheme } from "@/lib/theme";

// The choice lives in localStorage: other tabs announce changes with "storage";
// this one, with its own event. Without a choice the page follows the OS.
const CHANGE = "inboxa-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function osQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(DARK_QUERY) : null;
}

function subscribe(onChange: () => void) {
  const os = osQuery();
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  os?.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
    os?.removeEventListener("change", onChange);
  };
}

/** Is the page dark right now: the stored choice, or else the OS. */
function isDark(): boolean {
  let stored: ReturnType<typeof parseTheme> = "system";
  try {
    stored = parseTheme(localStorage.getItem(THEME_KEY));
  } catch {
    // Storage blocked: follow the OS.
  }
  if (stored !== "system") return stored === "dark";
  return osQuery()?.matches ?? false;
}

function choose(theme: "light" | "dark") {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the theme still applies until the page is closed.
  }
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(CHANGE));
}

/**
 * One button: a moon in light mode, a sun in dark mode. The page starts with
 * the OS's theme; a click switches to the other one and keeps it on this device.
 * Which icon shows is decided by CSS (`.theme-moon` / `.theme-sun` with
 * `light-dark()` in globals.css), so the right one is there before JavaScript runs.
 */
export function ThemeToggle({ label }: { label: string }) {
  // On the server (prerender) the theme is unknown: assumed light.
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={dark}
      onClick={() => choose(dark ? "light" : "dark")}
      className="relative inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <svg className="theme-moon absolute size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
      <svg className="theme-sun absolute size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
