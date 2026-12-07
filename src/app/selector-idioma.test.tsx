import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import { SelectorIdioma } from "./selector-idioma";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const { selector } = textosDe("en");

function renderizar(accion = vi.fn().mockResolvedValue(undefined)) {
  render(
    <SelectorIdioma
      actual="en"
      etiqueta={selector.etiqueta}
      nombres={selector.nombres}
      accion={accion}
    />,
  );
  return accion;
}

function boton(nombre: string) {
  return screen.getByRole<HTMLButtonElement>("button", { name: nombre });
}

describe("SelectorIdioma", () => {
  it("muestra los dos idiomas, cada uno en su idioma", () => {
    renderizar();
    screen.getByRole("navigation", { name: "Language" });
    boton("English");
    boton("Español");
  });

  it("marca el idioma actual y no deja volver a elegirlo", () => {
    renderizar();
    expect(boton("English").getAttribute("aria-current")).toBe("true");
    expect(boton("English").disabled).toBe(true);
    expect(boton("Español").getAttribute("aria-current")).toBeNull();
  });

  it("al elegir Español, llama a la acción y refresca la página", async () => {
    const accion = renderizar();

    fireEvent.click(boton("Español"));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(accion).toHaveBeenCalledWith("es");
  });

  it("actualiza el idioma del documento (accesibilidad)", () => {
    document.documentElement.lang = "xx";
    renderizar();
    expect(document.documentElement.lang).toBe("en");
  });
});
