import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { PanelView } from "./panel-view";

const { panel } = textsFor("en");

describe("PanelView", () => {
  test("greets by name", () => {
    render(<PanelView name="Tomás" texts={panel} />);
    expect(
      screen.getByRole("heading", { level: 1, name: panel.greeting("Tomás") }),
    ).toBeDefined();
  });

  test("in Spanish it greets in Spanish", () => {
    render(<PanelView name="Tomás" texts={textsFor("es").panel} />);
    expect(screen.getByRole("heading", { level: 1, name: "Hola, Tomás" })).toBeDefined();
  });
});
