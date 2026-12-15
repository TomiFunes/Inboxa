/** The user's color theme: the operating system's, or one forced on this device. */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Where the choice lives: per device, in the browser (no server read, pages stay static). */
export const THEME_KEY = "inboxa-theme";

/** "light" and "dark" are kept; anything else (nothing stored, an old value) is automatic. */
export function parseTheme(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

/**
 * Runs in <head> before the first paint, so a forced theme never flashes the
 * other one. Automatic = no attribute: the CSS follows the operating system.
 * A browser that blocks storage simply stays automatic.
 */
export const themeScript = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
