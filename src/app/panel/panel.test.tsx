import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { PanelView } from "./panel-view";

const signOut = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/auth/client", () => ({ authClient: { signOut } }));
// useRouter only works inside the Next app; here we fake it.
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { panel } = textsFor("en");

beforeEach(() => {
  signOut.mockReset();
  router.replace.mockReset();
  router.refresh.mockReset();
});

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

  test("signing out deletes the session and goes back to /login", async () => {
    signOut.mockResolvedValue({ data: { success: true } });
    render(<PanelView name="Tomás" workStartTime="09:00" texts={panel} />);

    fireEvent.click(screen.getByRole("button", { name: panel.signOut }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
