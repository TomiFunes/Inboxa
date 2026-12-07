import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import { VistaInicio } from "./vista-inicio";

describe("VistaInicio", () => {
  test("en inglés muestra el lema y el enlace para entrar", () => {
    const { inicio } = textosDe("en");
    render(<VistaInicio textos={inicio} />);
    expect(screen.getByRole("heading", { level: 1, name: "Inboxa" })).toBeDefined();
    expect(screen.getByText(inicio.lema)).toBeDefined();
    expect(screen.getByRole("link", { name: inicio.entrar }).getAttribute("href")).toBe("/login");
  });

  test("en español muestra el lema en español", () => {
    render(<VistaInicio textos={textosDe("es").inicio} />);
    expect(screen.getByText(/Tu correo leído, ordenado y resumido/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeDefined();
  });
});
