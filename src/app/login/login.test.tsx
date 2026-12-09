import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { LoginErrorNotice, LoginView } from "./login-view";

// Simulamos el cliente de Better Auth: en un test no queremos ir a Google.
const signInSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/client", () => ({
  authClient: { signIn: { social: signInSocial } },
}));

const { login } = textsFor("en");

beforeEach(() => {
  signInSocial.mockReset();
});

describe("VistaLogin", () => {
  test("muestra el título y el botón de Google", () => {
    render(<LoginView texts={login} />);
    expect(
      screen.getByRole("heading", { level: 1, name: login.title }),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: login.continueWithGoogle }),
    ).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("en español muestra los textos en español", () => {
    render(<LoginView texts={textsFor("es").login} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar a Inboxa" }),
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Continuar con Google" })).toBeDefined();
  });

  test("avisa si Google devolvió un error", () => {
    render(
      <LoginView texts={login}>
        <LoginErrorNotice text={login.googleError} />
      </LoginView>,
    );
    expect(screen.getByRole("alert").textContent).toBe(login.googleError);
  });

  test("el botón inicia el login con Google y vuelve al panel", () => {
    signInSocial.mockReturnValue(new Promise(() => {})); // queda redirigiendo
    render(<LoginView texts={login} />);

    fireEvent.click(screen.getByRole("button", { name: login.continueWithGoogle }));

    expect(signInSocial).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", callbackURL: "/panel" }),
    );
    // Mientras redirige, el botón se deshabilita para evitar doble clic.
    const button = screen.getByRole("button", { name: login.redirecting });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  test("si falla, muestra el error y reactiva el botón", async () => {
    signInSocial.mockResolvedValue({ error: { message: "falló" } });
    render(<LoginView texts={login} />);

    fireEvent.click(screen.getByRole("button", { name: login.continueWithGoogle }));

    expect((await screen.findByRole("alert")).textContent).toBe(login.couldNotConnect);
    const button = screen.getByRole("button", { name: login.continueWithGoogle });
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });
});
