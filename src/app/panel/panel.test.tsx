import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import { VistaPanel } from "./vista-panel";

const signOut = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/auth/cliente", () => ({ authCliente: { signOut } }));
// useRouter solo funciona dentro de la app de Next; acá lo simulamos.
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { panel } = textosDe("en");

beforeEach(() => {
  signOut.mockReset();
  router.replace.mockReset();
  router.refresh.mockReset();
});

describe("VistaPanel", () => {
  test("saluda por nombre y muestra la hora de entrada", () => {
    render(<VistaPanel nombre="Tomás" horaEntrada="08:30" textos={panel} />);
    expect(
      screen.getByRole("heading", { level: 1, name: panel.saludo("Tomás") }),
    ).toBeDefined();
    expect(screen.getByText(panel.resumenListo("08:30"))).toBeDefined();
  });

  test("en español saluda en español", () => {
    render(<VistaPanel nombre="Tomás" horaEntrada="08:30" textos={textosDe("es").panel} />);
    expect(screen.getByRole("heading", { level: 1, name: "Hola, Tomás" })).toBeDefined();
    expect(screen.getByText(/antes de las 08:30/)).toBeDefined();
  });

  test("cerrar sesión borra la sesión y vuelve a /login", async () => {
    signOut.mockResolvedValue({ data: { success: true } });
    render(<VistaPanel nombre="Tomás" horaEntrada="09:00" textos={panel} />);

    fireEvent.click(screen.getByRole("button", { name: panel.cerrarSesion }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
