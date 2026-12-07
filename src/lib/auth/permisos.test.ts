import { describe, expect, test } from "vitest";
import { incluyePermisoGmail, PERMISO_GMAIL } from "./permisos";

describe("incluyePermisoGmail", () => {
  test("lo encuentra en la lista separada por comas que guarda Better Auth", () => {
    expect(incluyePermisoGmail(`openid,email,profile,${PERMISO_GMAIL}`)).toBe(true);
  });

  test("también separada por espacios (formato de Google)", () => {
    expect(incluyePermisoGmail(`openid ${PERMISO_GMAIL}`)).toBe(true);
  });

  test("solo con el login no hay Gmail", () => {
    expect(incluyePermisoGmail("openid,email,profile")).toBe(false);
  });

  test("un permiso parecido no cuenta (gmail.readonly no alcanza)", () => {
    expect(
      incluyePermisoGmail("https://www.googleapis.com/auth/gmail.readonly"),
    ).toBe(false);
  });

  test("sin permisos guardados → false", () => {
    expect(incluyePermisoGmail(null)).toBe(false);
    expect(incluyePermisoGmail(undefined)).toBe(false);
  });
});
