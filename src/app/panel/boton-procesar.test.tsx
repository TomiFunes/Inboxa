import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import type { EstadoProcesamiento } from "./acciones";
import { BotonProcesar } from "./boton-procesar";

const { procesar } = textosDe("en");

function renderizar(accion: () => Promise<EstadoProcesamiento>) {
  render(
    <BotonProcesar
      accion={accion}
      texto={procesar.boton}
      textoProcesando={procesar.procesando}
      avisoReconectar={<p>aviso de reconexión</p>}
    />,
  );
}

const boton = () => screen.getByRole<HTMLButtonElement>("button");

describe("BotonProcesar", () => {
  it("muestra el texto del botón", () => {
    renderizar(vi.fn());
    expect(boton().textContent).toBe("Process now");
    expect(boton().disabled).toBe(false);
  });

  it("mientras corre, queda deshabilitado con el texto de procesando", async () => {
    let terminar!: (estado: EstadoProcesamiento) => void;
    renderizar(() => new Promise((resolve) => (terminar = resolve)));

    fireEvent.click(boton());

    await waitFor(() => expect(boton().textContent).toBe("Processing…"));
    expect(boton().disabled).toBe(true);
    terminar({ estado: "ok", mensaje: "listo" });
    await waitFor(() => expect(boton().disabled).toBe(false));
  });

  it("con ok, muestra el mensaje", async () => {
    renderizar(async () => ({ estado: "ok", mensaje: "Sorted 2 emails: 2 FYI" }));
    fireEvent.click(boton());
    await screen.findByText("Sorted 2 emails: 2 FYI");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("con error, muestra el texto como alerta", async () => {
    renderizar(async () => ({ estado: "error", mensaje: "Algo falló" }));
    fireEvent.click(boton());
    expect((await screen.findByRole("alert")).textContent).toBe("Algo falló");
  });

  it("con reconectar, muestra el aviso de reconexión", async () => {
    renderizar(async () => ({ estado: "reconectar" }));
    fireEvent.click(boton());
    await screen.findByText("aviso de reconexión");
  });

  it("funciona con los textos en español", () => {
    const es = textosDe("es").procesar;
    render(
      <BotonProcesar
        accion={vi.fn()}
        texto={es.boton}
        textoProcesando={es.procesando}
        avisoReconectar={null}
      />,
    );
    expect(boton().textContent).toBe("Procesar ahora");
  });
});
