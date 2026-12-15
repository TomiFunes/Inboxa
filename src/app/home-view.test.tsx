import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { HomeView } from "./home-view";

describe("HomeView", () => {
  test("in English: the headline, the explainer, sign in and a sample morning", () => {
    const en = textsFor("en");
    const { container } = render(<HomeView texts={en.home} trackStart={en.runStatus.trackStart} />);
    expect(screen.getByRole("heading", { level: 1, name: en.home.headline })).toBeDefined();
    expect(screen.getByText(en.home.explainer)).toBeDefined();
    expect(screen.getByRole("link", { name: en.home.signIn }).getAttribute("href")).toBe("/login");
    expect(screen.getByRole("link", { name: "See the demo" }).getAttribute("href")).toBe("/demo");
    expect(container.textContent).toContain("Inboxa 08:30");
    expect(container.textContent).toContain("Your day 09:00");
  });

  test("in Spanish", () => {
    const es = textsFor("es");
    const { container } = render(<HomeView texts={es.home} trackStart={es.runStatus.trackStart} />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Tu correo, ordenado y resumido antes de que empiece tu día.",
      }),
    ).toBeDefined();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Ver la demo" })).toBeDefined();
    expect(container.textContent).toContain("Tu jornada 09:00");
  });
});
