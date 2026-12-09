import { describe, expect, test } from "vitest";
import { shouldRedirectToLogin, hasSessionCookie, requiresLogin } from "@/lib/auth/routes";

describe("requiresLogin", () => {
  test.each(["/panel", "/panel/", "/panel/configuracion"])(
    "%s is private",
    (path) => {
      expect(requiresLogin(path)).toBe(true);
    },
  );

  test.each(["/", "/login", "/api/auth/callback/google", "/panelito"])(
    "%s is public",
    (path) => {
      // "/panelito" shares a prefix with "/panel" but is another route.
      expect(requiresLogin(path)).toBe(false);
    },
  );
});

describe("shouldRedirectToLogin", () => {
  test("private route without cookie → to /login", () => {
    expect(shouldRedirectToLogin("/panel", false)).toBe(true);
  });

  test("private route with cookie → passes (the database decides later)", () => {
    expect(shouldRedirectToLogin("/panel", true)).toBe(false);
  });

  test("public route without cookie → passes", () => {
    expect(shouldRedirectToLogin("/login", false)).toBe(false);
  });
});

describe("hasSessionCookie", () => {
  const request = (cookie?: string) =>
    new Request("http://localhost:3000/panel", {
      headers: cookie ? { cookie } : {},
    });

  test("no cookies → false", () => {
    expect(hasSessionCookie(request())).toBe(false);
  });

  test("with any other cookie → false", () => {
    expect(hasSessionCookie(request("tema=oscuro"))).toBe(false);
  });

  test("with Better Auth's session cookie → true", () => {
    expect(
      hasSessionCookie(request("better-auth.session_token=abc.firma")),
    ).toBe(true);
  });

  test("with the secure variant (HTTPS, in production) → true", () => {
    expect(
      hasSessionCookie(request("__Secure-better-auth.session_token=abc.firma")),
    ).toBe(true);
  });
});
