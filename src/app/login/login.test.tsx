import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AvisoErrorLogin, VistaLogin } from "./vista-login";

// Simulamos el cliente de Better Auth: en un test no queremos ir a Google.
const signInSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/cliente", () => ({
  authCliente: { signIn: { social: signInSocial } },
}));

beforeEach(() => {
  signInSocial.mockReset();
});

describe("VistaLogin", () => {
  test("muestra el título y el botón de Google", () => {
    render(<VistaLogin />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar a Inboxa" }),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Continuar con Google" }),
    ).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("avisa si Google devolvió un error", () => {
    render(<VistaLogin><AvisoErrorLogin /></VistaLogin>);
    expect(screen.getByRole("alert").textContent).toMatch(/no se completó/);
  });

  test("el botón inicia el login con Google y vuelve al panel", () => {
    signInSocial.mockReturnValue(new Promise(() => {})); // queda redirigiendo
    render(<VistaLogin />);

    fireEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));

    expect(signInSocial).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", callbackURL: "/panel" }),
    );
    // Mientras redirige, el botón se deshabilita para evitar doble clic.
    const boton = screen.getByRole("button", { name: "Redirigiendo a Google…" });
    expect((boton as HTMLButtonElement).disabled).toBe(true);
  });

  test("si falla, muestra el error y reactiva el botón", async () => {
    signInSocial.mockResolvedValue({ error: { message: "falló" } });
    render(<VistaLogin />);

    fireEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(
      /No pudimos conectar con Google/,
    );
    const boton = screen.getByRole("button", { name: "Continuar con Google" });
    expect((boton as HTMLButtonElement).disabled).toBe(false);
  });
});
