import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { PanelHeader } from "./panel-header";

const signOut = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const pathname = vi.hoisted(() => vi.fn(() => "/panel"));

vi.mock("@/lib/auth/client", () => ({ authClient: { signOut } }));
// useRouter and usePathname only work inside the Next app; here we fake them.
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: pathname }));

const en = textsFor("en");

beforeEach(() => {
  signOut.mockReset();
  router.replace.mockReset();
  router.refresh.mockReset();
  pathname.mockReturnValue("/panel");
});

describe("PanelHeader", () => {
  test("links Today and Settings and marks the current page", () => {
    pathname.mockReturnValue("/panel/settings");
    render(<PanelHeader texts={en} controls={null} />);
    const nav = screen.getByRole("navigation", { name: en.nav.label });
    const today = within(nav).getByRole("link", { name: en.nav.today });
    const settings = within(nav).getByRole("link", { name: en.nav.settings });
    expect(today.getAttribute("href")).toBe("/panel");
    expect(settings.getAttribute("href")).toBe("/panel/settings");
    expect(settings.getAttribute("aria-current")).toBe("page");
    expect(today.getAttribute("aria-current")).toBeNull();
  });

  test("the sections are Today, History and Settings, in that order", () => {
    render(<PanelHeader texts={en} controls={null} />);
    const nav = screen.getByRole("navigation", { name: en.nav.label });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([en.nav.today, en.nav.history, en.nav.settings]);
    expect(links[1].getAttribute("href")).toBe("/panel/history");
  });

  test("in Spanish", () => {
    render(<PanelHeader texts={textsFor("es")} controls={null} />);
    const nav = screen.getByRole("navigation", { name: "Secciones" });
    expect(within(nav).getByRole("link", { name: "Hoy" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "Ajustes" })).toBeDefined();
  });

  test("in the demo, links stay under /demo and the exit replaces sign out", () => {
    pathname.mockReturnValue("/demo/history");
    render(
      <PanelHeader texts={en} controls={null} basePath="/demo" exit={<button type="button">{"Exit demo"}</button>} />,
    );
    const nav = screen.getByRole("navigation", { name: en.nav.label });
    const hrefs = within(nav).getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(hrefs).toEqual(["/demo", "/demo/history", "/demo/settings"]);
    expect(within(nav).getByRole("link", { name: en.nav.history }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Inboxa" }).getAttribute("href")).toBe("/demo");
    expect(screen.getByRole("button", { name: "Exit demo" })).toBeDefined();
    expect(screen.queryByRole("button", { name: en.panel.signOut })).toBeNull();
  });

  test("shows the language selector it is given", () => {
    render(<PanelHeader texts={en} controls={<p>selector</p>} />);
    expect(screen.getByText("selector")).toBeDefined();
  });

  test("signing out deletes the session and goes back to /login", async () => {
    signOut.mockResolvedValue({ data: { success: true } });
    render(<PanelHeader texts={en} controls={null} />);

    fireEvent.click(screen.getByRole("button", { name: en.panel.signOut }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
