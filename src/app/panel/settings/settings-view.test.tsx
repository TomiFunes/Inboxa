import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { SettingsView } from "./settings-view";
import { SettingsSection } from "../settings-section";

describe("SettingsView", () => {
  test("titles the page and shows its sections", () => {
    render(
      <SettingsView title={textsFor("en").nav.settings}>
        <p>child</p>
      </SettingsView>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    expect(screen.getByText("child")).toBeTruthy();
  });

  test("in Spanish", () => {
    render(<SettingsView title={textsFor("es").nav.settings} />);
    expect(screen.getByRole("heading", { level: 1, name: "Ajustes" })).toBeTruthy();
  });
});

describe("SettingsSection", () => {
  test("is a region named by its title, with the description and the controls", () => {
    render(
      <SettingsSection id="demo" title="Automatic run" description="When Inboxa runs.">
        <button type="button">Save</button>
      </SettingsSection>,
    );
    const region = screen.getByRole("region", { name: "Automatic run" });
    expect(region.textContent).toContain("When Inboxa runs.");
    expect(screen.getByRole("heading", { level: 2, name: "Automatic run" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });
});
