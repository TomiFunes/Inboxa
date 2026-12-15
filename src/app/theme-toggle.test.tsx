import { afterEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { THEME_KEY } from "@/lib/theme";
import { ThemeToggle } from "./theme-toggle";

const label = textsFor("en").theme.label;

/** The operating system's color scheme, as matchMedia reports it. */
function osPrefersDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: dark && query === "(prefers-color-scheme: dark)",
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

const toggle = () => screen.getByRole("button", { name: label });

describe("ThemeToggle", () => {
  test("with nothing stored it follows a light OS, and one click turns dark mode on", () => {
    osPrefersDark(false);
    render(<ThemeToggle label={label} />);
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle());
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
  });

  test("with nothing stored it follows a dark OS, and one click turns it off", () => {
    osPrefersDark(true);
    render(<ThemeToggle label={label} />);
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle());
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  test("a stored choice wins over the OS", () => {
    osPrefersDark(false);
    localStorage.setItem(THEME_KEY, "dark");
    render(<ThemeToggle label={label} />);
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
  });

  test("draws a moon and a sun; the CSS shows the one that fits", () => {
    osPrefersDark(false);
    const { container } = render(<ThemeToggle label={label} />);
    expect(container.querySelector(".theme-moon")).not.toBeNull();
    expect(container.querySelector(".theme-sun")).not.toBeNull();
  });

  test("in Spanish", () => {
    osPrefersDark(false);
    render(<ThemeToggle label={textsFor("es").theme.label} />);
    expect(screen.getByRole("button", { name: "Modo oscuro" })).toBeDefined();
  });
});
