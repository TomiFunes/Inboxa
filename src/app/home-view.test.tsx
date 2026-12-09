import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { HomeView } from "./home-view";

describe("HomeView", () => {
  test("in English it shows the tagline and the sign-in link", () => {
    const { home } = textsFor("en");
    render(<HomeView texts={home} />);
    expect(screen.getByRole("heading", { level: 1, name: "Inboxa" })).toBeDefined();
    expect(screen.getByText(home.tagline)).toBeDefined();
    expect(screen.getByRole("link", { name: home.signIn }).getAttribute("href")).toBe("/login");
  });

  test("in Spanish it shows the tagline in Spanish", () => {
    render(<HomeView texts={textsFor("es").home} />);
    expect(screen.getByText(/Tu correo leído, ordenado y resumido/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeDefined();
  });
});
