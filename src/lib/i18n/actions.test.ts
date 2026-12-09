import { beforeEach, describe, expect, it, vi } from "vitest";

const fakeCookies = vi.hoisted(() => ({ set: vi.fn() }));
const session = vi.hoisted(() => ({ getSession: vi.fn() }));
const profile = vi.hoisted(() => ({ saveUserLanguage: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => fakeCookies }));
vi.mock("@/lib/auth/session", () => session);
vi.mock("@/lib/i18n/profile", () => profile);

const { changeLanguage } = await import("./actions");

describe("cambiarIdioma", () => {
  beforeEach(() => {
    fakeCookies.set.mockReset();
    session.getSession.mockReset();
    profile.saveUserLanguage.mockReset();
  });

  it("con sesión, escribe la cookie y el perfil", async () => {
    session.getSession.mockResolvedValue({ user: { id: "u1" } });

    await changeLanguage("es");

    expect(fakeCookies.set).toHaveBeenCalledWith("inboxa-language", "es", {
      maxAge: 31536000,
      sameSite: "lax",
      path: "/",
    });
    expect(profile.saveUserLanguage).toHaveBeenCalledWith("u1", "es");
  });

  it("sin sesión, solo escribe la cookie", async () => {
    session.getSession.mockResolvedValue(null);

    await changeLanguage("es");

    expect(fakeCookies.set).toHaveBeenCalledOnce();
    expect(profile.saveUserLanguage).not.toHaveBeenCalled();
  });

  it("si falla guardar el perfil, igual queda la cookie y no rompe la página", async () => {
    session.getSession.mockResolvedValue({ user: { id: "u1" } });
    profile.saveUserLanguage.mockRejectedValue(new Error("base caída"));
    const notice = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(changeLanguage("es")).resolves.toBeUndefined();

    expect(fakeCookies.set).toHaveBeenCalledOnce();
    expect(notice).toHaveBeenCalled();
    notice.mockRestore();
  });

  it("un idioma inválido no escribe nada y no falla", async () => {
    session.getSession.mockResolvedValue({ user: { id: "u1" } });

    await expect(changeLanguage("xx")).resolves.toBeUndefined();

    expect(fakeCookies.set).not.toHaveBeenCalled();
    expect(profile.saveUserLanguage).not.toHaveBeenCalled();
  });
});
