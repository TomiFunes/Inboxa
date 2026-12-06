import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import Home from "@/app/page";

test("la portada muestra el nombre del producto", () => {
  render(<Home />);
  expect(
    screen.getByRole("heading", { level: 1, name: "Inboxa" }),
  ).toBeDefined();
});

test("la portada lleva al login", () => {
  render(<Home />);
  expect(
    screen.getByRole("link", { name: "Entrar" }).getAttribute("href"),
  ).toBe("/login");
});

test("la portada explica qué hace Inboxa", () => {
  render(<Home />);
  expect(screen.getByText(/ordenado y resumido/i)).toBeDefined();
});
