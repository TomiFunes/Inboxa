import { describe, expect, test } from "vitest";
import { includesGmailScope, GMAIL_SCOPE } from "./scopes";

describe("incluyePermisoGmail", () => {
  test("lo encuentra en la lista separada por comas que guarda Better Auth", () => {
    expect(includesGmailScope(`openid,email,profile,${GMAIL_SCOPE}`)).toBe(true);
  });

  test("también separada por espacios (formato de Google)", () => {
    expect(includesGmailScope(`openid ${GMAIL_SCOPE}`)).toBe(true);
  });

  test("solo con el login no hay Gmail", () => {
    expect(includesGmailScope("openid,email,profile")).toBe(false);
  });

  test("un permiso parecido no cuenta (gmail.readonly no alcanza)", () => {
    expect(
      includesGmailScope("https://www.googleapis.com/auth/gmail.readonly"),
    ).toBe(false);
  });

  test("sin permisos guardados → false", () => {
    expect(includesGmailScope(null)).toBe(false);
    expect(includesGmailScope(undefined)).toBe(false);
  });
});
