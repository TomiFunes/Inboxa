import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { PanelView } from "./panel-view";

const { panel } = textsFor("en");

describe("PanelView", () => {
  test("greets by name and shows the work start time", () => {
    render(<PanelView name="Tomás" workStartTime="08:30" texts={panel} />);
    expect(
      screen.getByRole("heading", { level: 1, name: panel.greeting("Tomás") }),
    ).toBeDefined();
    expect(screen.getByText(panel.summaryReady("08:30"))).toBeDefined();
  });

  test("in Spanish it greets in Spanish", () => {
    render(<PanelView name="Tomás" workStartTime="08:30" texts={textsFor("es").panel} />);
    expect(screen.getByRole("heading", { level: 1, name: "Hola, Tomás" })).toBeDefined();
    expect(screen.getByText(/antes de las 08:30/)).toBeDefined();
  });
});
