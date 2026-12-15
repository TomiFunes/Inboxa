// The palette in globals.css, checked against WCAG 2.2 contrast minimums in
// both themes: 4.5:1 for text, 3:1 for the edges of controls and for marks.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const root = /:root\s*\{([^}]*)\}/.exec(css)![1];

const HEX = "#[0-9a-fA-F]{6}";
/** `--x: light-dark(#light, #dark)` gives both sides; `--x: #hex` is the same in both themes. */
function tokens(side: 0 | 1): Record<string, string> {
  const result: Record<string, string> = {};
  for (const m of root.matchAll(new RegExp(`--([\\w-]+):\\s*light-dark\\((${HEX}),\\s*(${HEX})\\)`, "g"))) {
    result[m[1]] = m[2 + side];
  }
  for (const m of root.matchAll(new RegExp(`--([\\w-]+):\\s*(${HEX})`, "g"))) {
    result[m[1]] ??= m[2];
  }
  return result;
}

const light = tokens(0);
const dark = tokens(1);

describe("theme switch", () => {
  test("each color is written once, with its dark side, and no media query copies them", () => {
    expect(light.background).toBe("#f6f7fb");
    expect(dark.background).toBe("#10162a");
    expect(css).not.toContain("prefers-color-scheme");
  });

  test("the theme button's moon shows while light and its sun while dark", () => {
    expect(css).toMatch(/\.theme-moon\s*\{\s*color:\s*light-dark\(currentColor,\s*transparent\);/);
    expect(css).toMatch(/\.theme-sun\s*\{\s*color:\s*light-dark\(transparent,\s*currentColor\);/);
  });

  test("data-theme forces one side; without it the operating system decides", () => {
    expect(root).toMatch(/color-scheme:\s*light dark/);
    expect(css).toMatch(/\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;/);
    expect(css).toMatch(/\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;/);
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS: [string, string, number][] = [
  ["foreground", "background", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["primary", "background", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["destructive", "background", 4.5],
  ["success", "background", 4.5],
  ["warning-foreground", "warning", 4.5],
  ["input", "background", 3],
  ["input", "card", 3],
  ["dawn", "background", 3],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme", (_name, theme: Record<string, string>) => {
  test.each(PAIRS)("%s on %s reaches %s:1", (front, back, minimum) => {
    expect(theme[front], `--${front} is missing`).toBeDefined();
    expect(theme[back], `--${back} is missing`).toBeDefined();
    expect(contrast(theme[front], theme[back])).toBeGreaterThanOrEqual(minimum);
  });
});
