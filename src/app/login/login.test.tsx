import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import { AvisoErrorLogin, VistaLogin } from "./vista-login";

// Simulamos el cliente de Better Auth: en un test no queremos ir a Google.
const signInSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/cliente", () => ({
  authCliente: { signIn: { social: signInSocial } },
}));

const { login } = textosDe("en");

beforeEach(() => {
  signInSocial.mockReset();
});

describe("VistaLogin", () => {
  test("muestra el título y el botón de Google", () => {
    render(<VistaLogin textos={login} />);
    expect(
      screen.getByRole("heading", { level: 1, name: login.titulo }),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: login.continuarConGoogle }),
    ).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("en español muestra los textos en español", () => {
    render(<VistaLogin textos={textosDe("es").login} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar a Inboxa" }),
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Continuar con Google" })).toBeDefined();
  });

  test("avisa si Google devolvió un error", () => {
    render(
      <VistaLogin textos={login}>
        <AvisoErrorLogin texto={login.errorGoogle} />
      </VistaLogin>,
    );
    expect(screen.getByRole("alert").textContent).toBe(login.errorGoogle);
  });

  test("el botón inicia el login con Google y vuelve al panel", () => {
    signInSocial.mockReturnValue(new Promise(() => {})); // queda redirigiendo
    render(<VistaLogin textos={login} />);

    fireEvent.click(screen.getByRole("button", { name: login.continuarConGoogle }));

    expect(signInSocial).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", callbackURL: "/panel" }),
    );
    // Mientras redirige, el botón se deshabilita para evitar doble clic.
    const boton = screen.getByRole("button", { name: login.redirigiendo });
    expect((boton as HTMLButtonElement).disabled).toBe(true);
  });

  test("si falla, muestra el error y reactiva el botón", async () => {
    signInSocial.mockResolvedValue({ error: { message: "falló" } });
    render(<VistaLogin textos={login} />);

    fireEvent.click(screen.getByRole("button", { name: login.continuarConGoogle }));

    expect((await screen.findByRole("alert")).textContent).toBe(login.noPudimosConectar);
    const boton = screen.getByRole("button", { name: login.continuarConGoogle });
    expect((boton as HTMLButtonElement).disabled).toBe(false);
  });
});
