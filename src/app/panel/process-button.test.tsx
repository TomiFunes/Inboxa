import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import type { ProcessingState } from "./actions";
import { ProcessButton } from "./process-button";

const { processNow } = textsFor("en");

function renderButton(action: () => Promise<ProcessingState>) {
  render(
    <ProcessButton
      action={action}
      text={processNow.button}
      processingText={processNow.processing}
      reconnectNotice={<p>aviso de reconexión</p>}
    />,
  );
}

const button = () => screen.getByRole<HTMLButtonElement>("button");

describe("BotonProcesar", () => {
  it("muestra el texto del botón", () => {
    renderButton(vi.fn());
    expect(button().textContent).toBe("Process now");
    expect(button().disabled).toBe(false);
  });

  it("mientras corre, queda deshabilitado con el texto de procesando", async () => {
    let finish!: (status: ProcessingState) => void;
    renderButton(() => new Promise((resolve) => (finish = resolve)));

    fireEvent.click(button());

    await waitFor(() => expect(button().textContent).toBe("Processing…"));
    expect(button().disabled).toBe(true);
    finish({ status: "ok", message: "listo" });
    await waitFor(() => expect(button().disabled).toBe(false));
  });

  it("con ok, muestra el mensaje", async () => {
    renderButton(async () => ({ status: "ok", message: "Sorted 2 emails: 2 FYI" }));
    fireEvent.click(button());
    await screen.findByText("Sorted 2 emails: 2 FYI");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("con error, muestra el texto como alerta", async () => {
    renderButton(async () => ({ status: "error", message: "Algo falló" }));
    fireEvent.click(button());
    expect((await screen.findByRole("alert")).textContent).toBe("Algo falló");
  });

  it("con reconectar, muestra el aviso de reconexión", async () => {
    renderButton(async () => ({ status: "reconectar" }));
    fireEvent.click(button());
    await screen.findByText("aviso de reconexión");
  });

  it("funciona con los textos en español", () => {
    const es = textsFor("es").processNow;
    render(
      <ProcessButton
        action={vi.fn()}
        text={es.button}
        processingText={es.processing}
        reconnectNotice={null}
      />,
    );
    expect(button().textContent).toBe("Procesar ahora");
  });
});
