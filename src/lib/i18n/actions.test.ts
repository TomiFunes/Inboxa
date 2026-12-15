import { beforeEach, describe, expect, it, vi } from "vitest";

const fakeCookies = vi.hoisted(() => ({ set: vi.fn() }));
const session = vi.hoisted(() => ({ getSession: vi.fn() }));
const profile = vi.hoisted(() => ({ saveUserLanguage: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => fakeCookies }));
vi.mock("@/lib/auth/session", () => session);
vi.mock("@/lib/i18n/profile", () => profile);

const { changeCookieLanguage, changeLanguage } = await import("./actions");

describe("changeLanguage", () => {
  beforeEach(() => {
    fakeCookies.set.mockReset();
    session.getSession.mockReset();
    profile.saveUserLanguage.mockReset();
  });

  it("with a session, writes the cookie and the profile", async () => {
    session.getSession.mockResolvedValue({ user: { id: "u1" } });

    await changeLanguage("es");

    expect(fakeCookies.set).toHaveBeenCalledWith("inboxa-language", "es", {
      maxAge: 31536000,
      sameSite: "lax",
      path: "/",
    });
    expect(profile.saveUserLanguage).toHaveBeenCalledWith("u1", "es");
  });

  it("without a session, only writes the cookie", async () => {
    session.getSession.mockResolvedValue(null);

    await changeLanguage("es");

    expect(fakeCookies.set).toHaveBeenCalledOnce();
    expect(profile.saveUserLanguage).not.toHaveBeenCalled();
  });

  it("if saving the profile fails, the cookie stays and the page does not break", async () => {
    session.getSession.mockResolvedValue({ user: { id: "u1" } });
    profile.saveUserLanguage.mockRejectedValue(new Error("database down"));
    const notice = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(changeLanguage("es")).resolves.toBeUndefined();

    expect(fakeCookies.set).toHaveBeenCalledOnce();
    expect(notice).toHaveBeenCalled();
    notice.mockRestore();
  });

  it("an invalid language writes nothing and does not fail", async () => {
    session.getSession.mockResolvedValue({ user: { id: "u1" } });

    await expect(changeLanguage("xx")).resolves.toBeUndefined();

    expect(fakeCookies.set).not.toHaveBeenCalled();
    expect(profile.saveUserLanguage).not.toHaveBeenCalled();
  });
});

describe("changeCookieLanguage", () => {
  beforeEach(() => {
    fakeCookies.set.mockReset();
    session.getSession.mockReset();
    profile.saveUserLanguage.mockReset();
    session.getSession.mockResolvedValue({ user: { id: "u1" } });
  });

  it("writes only the cookie, even with a session (the demo never touches the profile)", async () => {
    await changeCookieLanguage("es");
    expect(fakeCookies.set).toHaveBeenCalledWith("inboxa-language", "es", {
      maxAge: 31536000,
      sameSite: "lax",
      path: "/",
    });
    expect(session.getSession).not.toHaveBeenCalled();
    expect(profile.saveUserLanguage).not.toHaveBeenCalled();
  });

  it("ignores an invalid value", async () => {
    await changeCookieLanguage("fr");
    expect(fakeCookies.set).not.toHaveBeenCalled();
  });
});
