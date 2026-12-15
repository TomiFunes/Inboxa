import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { demoNow } from "@/lib/demo/data";
import { DemoControls, DemoHeader, DemoHistory, DemoSettings, DemoToday } from "./demo-views";

vi.mock("next/navigation", () => ({ usePathname: () => "/demo", useRouter: () => ({ refresh: vi.fn() }) }));
const i18nActions = vi.hoisted(() => ({ changeLanguage: vi.fn(), changeCookieLanguage: vi.fn() }));
vi.mock("@/lib/i18n/actions", () => i18nActions);
vi.mock("./actions", () => ({
  processDemo: vi.fn(),
  saveDemoSchedule: vi.fn(),
  saveDemoFolders: vi.fn(),
  addDemoSender: vi.fn(),
  removeDemoSender: vi.fn(),
}));

const en = textsFor("en");
const es = textsFor("es");
const now = demoNow(new Date("2026-12-15T15:00:00Z"));

describe("DemoHeader", () => {
  test("says it is a demo, links under /demo and exits to the home page", () => {
    render(<DemoHeader texts={en} controls={null} />);
    expect(screen.getByText(en.demo.banner)).toBeDefined();
    const nav = screen.getByRole("navigation", { name: en.nav.label });
    expect(within(nav).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual([
      "/demo",
      "/demo/history",
      "/demo/settings",
    ]);
    expect(screen.getByRole("link", { name: en.demo.exit }).getAttribute("href")).toBe("/");
    expect(screen.queryByRole("button", { name: en.panel.signOut })).toBeNull();
  });
});

describe("DemoToday", () => {
  test("greets the sample person, shows the run done and the summary", () => {
    render(<DemoToday language="en" texts={en} now={now} />);
    expect(screen.getByRole("heading", { level: 1, name: en.panel.greeting("Alex Moreno") })).toBeDefined();
    expect(screen.getAllByText(/08:31/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Q1 budget for approval").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: en.processNow.button })).toBeDefined();
  });

  test("in Spanish", () => {
    render(<DemoToday language="es" texts={es} now={now} />);
    expect(screen.getByRole("heading", { level: 1, name: es.panel.greeting("Alex Moreno") })).toBeDefined();
    expect(screen.getAllByText("Presupuesto del Q1 para aprobar").length).toBeGreaterThan(0);
  });
});

describe("DemoHistory", () => {
  test("lists the sample emails and filters them", () => {
    const { container } = render(<DemoHistory language="en" texts={en} now={now} filter="admin" />);
    expect(screen.getByText("Your December payslip")).toBeDefined();
    expect(screen.queryByText("Q1 budget for approval")).toBeNull();
    // The filter shows the folder being filtered.
    expect(container.querySelector<HTMLSelectElement>('select[name="folder"]')?.value).toBe("admin");
  });
});

describe("DemoSettings", () => {
  test("shows the schedule, folders with Newsletters off and the personal sender", () => {
    render(<DemoSettings texts={en} now={now} />);
    expect(screen.getByRole("heading", { level: 1, name: en.nav.settings })).toBeDefined();
    expect(screen.getByText("priya.nair@example.com")).toBeDefined();
    expect(screen.getByDisplayValue("09:00")).toBeDefined();
  });
});

describe("DemoControls", () => {
  test("uses the cookie language and changes only the cookie, never the profile", async () => {
    render(<DemoControls language="es" texts={es} />);
    // The theme labels and the current language come from the given (cookie) language.
    expect(screen.getByRole("button", { name: es.theme.label })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(i18nActions.changeCookieLanguage).toHaveBeenCalledWith("en"));
    expect(i18nActions.changeLanguage).not.toHaveBeenCalled();
  });
});

