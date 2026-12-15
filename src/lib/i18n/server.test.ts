import { beforeEach, describe, expect, it, vi } from "vitest";

// The cookies the browser sends, by name.
const jar = vi.hoisted(() => new Map<string, string>());
const session = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
  }),
}));
vi.mock("@/lib/auth/session", () => session);

const { getCookieLanguage, getLanguage } = await import("./server");

describe("getLanguage", () => {
  beforeEach(() => {
    jar.clear();
    session.getSession.mockReset();
  });

  it("with the es cookie, returns es without querying the session", async () => {
    jar.set("inboxa-language", "es");
    expect(await getLanguage()).toBe("es");
    expect(session.getSession).not.toHaveBeenCalled();
  });

  it("without a cookie, uses the profile language", async () => {
    session.getSession.mockResolvedValue({ user: { language: "es" } });
    expect(await getLanguage()).toBe("es");
  });

  it("with neither cookie nor session, English", async () => {
    session.getSession.mockResolvedValue(null);
    expect(await getLanguage()).toBe("en");
  });

  it("ignores the old language cookie", async () => {
    jar.set("inboxa-idioma", "es");
    session.getSession.mockResolvedValue({ user: { language: "en" } });
    expect(await getLanguage()).toBe("en");
  });
});

describe("getCookieLanguage", () => {
  beforeEach(() => {
    jar.clear();
    session.getSession.mockReset();
    session.getSession.mockRejectedValue(new Error("no session in the demo"));
  });

  it("uses the cookie and never the session", async () => {
    jar.set("inboxa-language", "es");
    expect(await getCookieLanguage()).toBe("es");
    expect(session.getSession).not.toHaveBeenCalled();
  });

  it("without a cookie, English, still without the session", async () => {
    expect(await getCookieLanguage()).toBe("en");
    expect(session.getSession).not.toHaveBeenCalled();
  });
});
