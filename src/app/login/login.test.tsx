import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { LoginErrorNotice, LoginView } from "./login-view";

// We fake the Better Auth client: a test must not go to Google.
const signInSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/client", () => ({
  authClient: { signIn: { social: signInSocial } },
}));

const { login } = textsFor("en");

beforeEach(() => {
  signInSocial.mockReset();
});

describe("LoginView", () => {
  test("shows the title and the Google button", () => {
    render(<LoginView texts={login} />);
    expect(
      screen.getByRole("heading", { level: 1, name: login.title }),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: login.continueWithGoogle }),
    ).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("in Spanish it shows the texts in Spanish", () => {
    render(<LoginView texts={textsFor("es").login} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar a Inboxa" }),
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Continuar con Google" })).toBeDefined();
  });

  test("warns if Google returned an error", () => {
    render(
      <LoginView texts={login}>
        <LoginErrorNotice text={login.googleError} />
      </LoginView>,
    );
    expect(screen.getByRole("alert").textContent).toBe(login.googleError);
  });

  test("the button starts the Google login and comes back to the panel", () => {
    signInSocial.mockReturnValue(new Promise(() => {})); // still redirecting
    render(<LoginView texts={login} />);

    fireEvent.click(screen.getByRole("button", { name: login.continueWithGoogle }));

    expect(signInSocial).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", callbackURL: "/panel" }),
    );
    // While it redirects, the button is disabled to avoid a double click.
    const button = screen.getByRole("button", { name: login.redirecting });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  test("if it fails, it shows the error and enables the button again", async () => {
    signInSocial.mockResolvedValue({ error: { message: "failed" } });
    render(<LoginView texts={login} />);

    fireEvent.click(screen.getByRole("button", { name: login.continueWithGoogle }));

    expect((await screen.findByRole("alert")).textContent).toBe(login.couldNotConnect);
    const button = screen.getByRole("button", { name: login.continueWithGoogle });
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });
});
