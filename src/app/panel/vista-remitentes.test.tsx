import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import { VistaRemitentes } from "./vista-remitentes";

const en = textosDe("en").remitentes;
const es = textosDe("es").remitentes;
const acciones = { agregar: vi.fn(), quitar: vi.fn() };

describe("VistaRemitentes", () => {
  test("lista cada dirección con su botón para quitarla", () => {
    render(
      <VistaRemitentes
        remitentes={[
          { id: "r1", email: "ana@x.com" },
          { id: "r2", email: "mili@gmail.com" },
        ]}
        textos={en}
        {...acciones}
      />,
    );
    const filas = screen.getAllByRole("listitem");
    expect(filas).toHaveLength(2);
    expect(within(filas[1]).getByText("mili@gmail.com")).toBeTruthy();
    expect(within(filas[1]).getByRole("button", { name: en.quitar })).toBeTruthy();
  });

  test("sin direcciones muestra el aviso y el formulario para agregar", () => {
    render(<VistaRemitentes remitentes={[]} textos={en} {...acciones} />);
    expect(screen.getByText(en.vacio)).toBeTruthy();
    expect(screen.getByRole("textbox", { name: en.placeholder })).toBeTruthy();
    expect(screen.getByRole("button", { name: en.agregar })).toBeTruthy();
  });

  test("en español", () => {
    render(<VistaRemitentes remitentes={[]} textos={es} {...acciones} />);
    expect(screen.getByRole("heading", { name: es.titulo })).toBeTruthy();
    expect(screen.getByText(es.explicacion)).toBeTruthy();
  });
});
