import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { SendersView } from "./senders-view";

const en = textsFor("en").senders;
const es = textsFor("es").senders;
const actions = { add: vi.fn(), remove: vi.fn() };

describe("VistaRemitentes", () => {
  test("lista cada dirección con su botón para quitarla", () => {
    render(
      <SendersView
        senders={[
          { id: "r1", email: "ana@x.com" },
          { id: "r2", email: "mili@gmail.com" },
        ]}
        texts={en}
        {...actions}
      />,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText("mili@gmail.com")).toBeTruthy();
    expect(within(rows[1]).getByRole("button", { name: en.remove })).toBeTruthy();
  });

  test("sin direcciones muestra el aviso y el formulario para agregar", () => {
    render(<SendersView senders={[]} texts={en} {...actions} />);
    expect(screen.getByText(en.empty)).toBeTruthy();
    expect(screen.getByRole("textbox", { name: en.placeholder })).toBeTruthy();
    expect(screen.getByRole("button", { name: en.add })).toBeTruthy();
  });

  test("en español", () => {
    render(<SendersView senders={[]} texts={es} {...actions} />);
    expect(screen.getByRole("heading", { name: es.title })).toBeTruthy();
    expect(screen.getByText(es.explanation)).toBeTruthy();
  });
});
