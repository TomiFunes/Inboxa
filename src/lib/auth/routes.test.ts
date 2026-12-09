import { describe, expect, test } from "vitest";
import { shouldRedirectToLogin, hasSessionCookie, requiresLogin } from "@/lib/auth/routes";

describe("requiereLogin", () => {
  test.each(["/panel", "/panel/", "/panel/configuracion"])(
    "%s es privada",
    (path) => {
      expect(requiresLogin(path)).toBe(true);
    },
  );

  test.each(["/", "/login", "/api/auth/callback/google", "/panelito"])(
    "%s es pública",
    (path) => {
      // "/panelito" comparte prefijo con "/panel" pero es otra ruta.
      expect(requiresLogin(path)).toBe(false);
    },
  );
});

describe("debeIrALogin", () => {
  test("ruta privada sin cookie → a /login", () => {
    expect(shouldRedirectToLogin("/panel", false)).toBe(true);
  });

  test("ruta privada con cookie → pasa (la base decide después)", () => {
    expect(shouldRedirectToLogin("/panel", true)).toBe(false);
  });

  test("ruta pública sin cookie → pasa", () => {
    expect(shouldRedirectToLogin("/login", false)).toBe(false);
  });
});

describe("hayCookieDeSesion", () => {
  const request = (cookie?: string) =>
    new Request("http://localhost:3000/panel", {
      headers: cookie ? { cookie } : {},
    });

  test("sin cookies → false", () => {
    expect(hasSessionCookie(request())).toBe(false);
  });

  test("con otra cookie cualquiera → false", () => {
    expect(hasSessionCookie(request("tema=oscuro"))).toBe(false);
  });

  test("con la cookie de sesión de Better Auth → true", () => {
    expect(
      hasSessionCookie(request("better-auth.session_token=abc.firma")),
    ).toBe(true);
  });

  test("con la variante segura (HTTPS, en producción) → true", () => {
    expect(
      hasSessionCookie(request("__Secure-better-auth.session_token=abc.firma")),
    ).toBe(true);
  });
});
