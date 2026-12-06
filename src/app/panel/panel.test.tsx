import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { VistaPanel } from "./vista-panel";

const signOut = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/auth/cliente", () => ({ authCliente: { signOut } }));
// useRouter solo funciona dentro de la app de Next; acá lo simulamos.
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  signOut.mockReset();
  router.replace.mockReset();
  router.refresh.mockReset();
});

describe("VistaPanel", () => {
  test("saluda por nombre y muestra la hora de entrada", () => {
    render(<VistaPanel nombre="Tomás" horaEntrada="08:30" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Hola, Tomás" }),
    ).toBeDefined();
    expect(screen.getByText(/antes de las 08:30/)).toBeDefined();
  });

  test("cerrar sesión borra la sesión y vuelve a /login", async () => {
    signOut.mockResolvedValue({ data: { success: true } });
    render(<VistaPanel nombre="Tomás" horaEntrada="09:00" />);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
