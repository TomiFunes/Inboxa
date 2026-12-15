# Theme switch (light / dark / automatic) — short design

Approved by the author on 2026-12-15 ("dale arrancá").

## Intent

Dark mode follows the operating system only. The user wants to choose: automatic (the OS),
light or dark.

## Decided

- **Stored per device** in `localStorage` (`inboxa-theme`: `"light"` | `"dark"`; absent =
  automatic). No database, no server read: pages stay prerendered (`cacheComponents`).
- **No flash:** an inline script in `<head>` sets `<html data-theme>` before the first paint.
  An unknown stored value, or a browser that blocks `localStorage`, means automatic.
- **CSS:** every color token is written once as `light-dark(light, dark)`; `color-scheme`
  picks the side (`light dark` by default = the OS; `[data-theme=light]` → `light`;
  `[data-theme=dark]` → `dark`). Without JavaScript it stays automatic.
- **Control:** a "Theme" group next to the language selector in both headers (panel and
  public pages), same look as the language buttons: Automatic / Light / Dark
  (Automático / Claro / Oscuro). Changes at once, no reload.

## Approaches considered

- Cookie read on the server: makes `<html>` dynamic (or needs Suspense around the whole app).
  Rejected.
- Duplicating the dark tokens under `[data-theme=dark]` and inside the media query: two copies of
  every dark color. Rejected for `light-dark()` (baseline since 2024).

## Tasks

1. `src/lib/theme.ts` (pure): `THEMES = ["system", "light", "dark"]`, `type Theme`,
   `THEME_KEY = "inboxa-theme"`, `parseTheme(value: string | null): Theme`, `themeScript: string`
   (the inline script). Tests run the script against a fake `document` and `localStorage`
   (stored dark → `data-theme="dark"`; nothing, `"blue"` or a throwing `localStorage` → no
   attribute).
2. `globals.css` with `light-dark()` and the `color-scheme` rules; `theme-contrast.test.ts` reads
   both sides of each `light-dark()`.
3. `ThemeSelector` (client) + texts `theme: { label, names }` (en / es), in `site-header.tsx` and
   `panel-header.tsx`; the script in the root layout's `<head>`. Tests: current choice marked,
   choosing dark stores it and sets `data-theme`, choosing automatic removes both; one test in
   Spanish.
4. Docs: CLAUDE.md UI bullet ("dark follows the OS" → the switch), full check.
