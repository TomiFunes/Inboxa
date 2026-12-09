import { describe, expect, test } from "vitest";
import { debeIrALogin, hayCookieDeSesion, requiereLogin } from "@/lib/auth/routes";

describe("requiereLogin", () => {
  test.each(["/panel", "/panel/", "/panel/configuracion"])(
    "%s es privada",
    (ruta) => {
      expect(requiereLogin(ruta)).toBe(true);
    },
  );

  test.each(["/", "/login", "/api/auth/callback/google", "/panelito"])(
    "%s es pública",
    (ruta) => {
      // "/panelito" comparte prefijo con "/panel" pero es otra ruta.
      expect(requiereLogin(ruta)).toBe(false);
    },
  );
});

describe("debeIrALogin", () => {
  test("ruta privada sin cookie → a /login", () => {
    expect(debeIrALogin("/panel", false)).toBe(true);
  });

  test("ruta privada con cookie → pasa (la base decide después)", () => {
    expect(debeIrALogin("/panel", true)).toBe(false);
  });

  test("ruta pública sin cookie → pasa", () => {
    expect(debeIrALogin("/login", false)).toBe(false);
  });
});

describe("hayCookieDeSesion", () => {
  const pedido = (cookie?: string) =>
    new Request("http://localhost:3000/panel", {
      headers: cookie ? { cookie } : {},
    });

  test("sin cookies → false", () => {
    expect(hayCookieDeSesion(pedido())).toBe(false);
  });

  test("con otra cookie cualquiera → false", () => {
    expect(hayCookieDeSesion(pedido("tema=oscuro"))).toBe(false);
  });

  test("con la cookie de sesión de Better Auth → true", () => {
    expect(
      hayCookieDeSesion(pedido("better-auth.session_token=abc.firma")),
    ).toBe(true);
  });

  test("con la variante segura (HTTPS, en producción) → true", () => {
    expect(
      hayCookieDeSesion(pedido("__Secure-better-auth.session_token=abc.firma")),
    ).toBe(true);
  });
});
