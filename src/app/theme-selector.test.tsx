import { afterEach, describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { THEME_KEY } from "@/lib/theme";
import { ThemeSelector } from "./theme-selector";

const en = textsFor("en").theme;

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

const group = () => screen.getByRole("group", { name: en.label });

describe("ThemeSelector", () => {
  test("automatic is the current choice when nothing is stored", () => {
    render(<ThemeSelector label={en.label} names={en.names} />);
    const auto = within(group()).getByRole("button", { name: en.names.system });
    expect(auto.getAttribute("aria-pressed")).toBe("true");
    expect(within(group()).getByRole("button", { name: en.names.dark }).getAttribute("aria-pressed")).toBe("false");
  });

  test("a stored theme is shown as the current one", () => {
    localStorage.setItem(THEME_KEY, "light");
    render(<ThemeSelector label={en.label} names={en.names} />);
    expect(within(group()).getByRole("button", { name: en.names.light }).getAttribute("aria-pressed")).toBe("true");
  });

  test("choosing dark stores it and applies it at once", () => {
    render(<ThemeSelector label={en.label} names={en.names} />);
    fireEvent.click(within(group()).getByRole("button", { name: en.names.dark }));
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(within(group()).getByRole("button", { name: en.names.dark }).getAttribute("aria-pressed")).toBe("true");
  });

  test("choosing automatic forgets the choice", () => {
    localStorage.setItem(THEME_KEY, "dark");
    document.documentElement.dataset.theme = "dark";
    render(<ThemeSelector label={en.label} names={en.names} />);
    fireEvent.click(within(group()).getByRole("button", { name: en.names.system }));
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  test("in Spanish", () => {
    const es = textsFor("es").theme;
    render(<ThemeSelector label={es.label} names={es.names} />);
    const tema = screen.getByRole("group", { name: "Tema" });
    expect(within(tema).getByRole("button", { name: "Oscuro" })).toBeDefined();
    expect(within(tema).getByRole("button", { name: "Automático" })).toBeDefined();
  });
});
