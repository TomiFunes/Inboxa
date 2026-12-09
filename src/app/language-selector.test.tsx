import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { LanguageSelector } from "./language-selector";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const { selector } = textsFor("en");

function renderSelector(action = vi.fn().mockResolvedValue(undefined)) {
  render(
    <LanguageSelector
      current="en"
      label={selector.label}
      names={selector.names}
      action={action}
    />,
  );
  return action;
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>("button", { name: name });
}

describe("SelectorIdioma", () => {
  it("muestra los dos idiomas, cada uno en su idioma", () => {
    renderSelector();
    screen.getByRole("navigation", { name: "Language" });
    button("English");
    button("Español");
  });

  it("marca el idioma actual y no deja volver a elegirlo", () => {
    renderSelector();
    expect(button("English").getAttribute("aria-current")).toBe("true");
    expect(button("English").disabled).toBe(true);
    expect(button("Español").getAttribute("aria-current")).toBeNull();
  });

  it("al elegir Español, llama a la acción y refresca la página", async () => {
    const action = renderSelector();

    fireEvent.click(button("Español"));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(action).toHaveBeenCalledWith("es");
  });

  it("actualiza el idioma del documento (accesibilidad)", () => {
    document.documentElement.lang = "xx";
    renderSelector();
    expect(document.documentElement.lang).toBe("en");
  });
});
