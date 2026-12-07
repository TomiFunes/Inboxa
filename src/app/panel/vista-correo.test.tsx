import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { PERMISO_GMAIL } from "@/lib/auth/permisos";
import type { Mail } from "@/lib/correo/tipos";
import { ConectarGmail, ListaMails, nombreRemitente } from "./vista-correo";

const linkSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/cliente", () => ({ authCliente: { linkSocial } }));

beforeEach(() => {
  linkSocial.mockReset();
});

describe("nombreRemitente", () => {
  test.each([
    ["Ana Pérez <ana@empresa.com>", "Ana Pérez"],
    ['"Pérez, Ana" <ana@empresa.com>', "Pérez, Ana"],
    ["<avisos@banco.com>", "avisos@banco.com"],
    ["avisos@banco.com", "avisos@banco.com"],
    ["", "(remitente desconocido)"],
  ])("%s → %s", (de, esperado) => {
    expect(nombreRemitente(de)).toBe(esperado);
  });
});

describe("ConectarGmail", () => {
  test("invita a conectar y pide el permiso de Gmail sobre la cuenta de Google", () => {
    linkSocial.mockReturnValue(new Promise(() => {}));
    render(<ConectarGmail />);

    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Conectar Gmail" }));

    expect(linkSocial).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        scopes: [PERMISO_GMAIL],
        callbackURL: "/panel",
      }),
    );
  });

  test("si se perdió el acceso, avisa y ofrece reconectar", () => {
    render(<ConectarGmail motivo="reconectar" />);
    expect(screen.getByRole("alert").textContent).toMatch(/Perdimos el acceso/);
    expect(screen.getByRole("button", { name: "Volver a conectar Gmail" })).toBeDefined();
  });

  test("aclara que Inboxa nunca envía ni borra", () => {
    render(<ConectarGmail />);
    expect(screen.getByText(/Nunca envía ni borra/)).toBeDefined();
  });
});

describe("ListaMails", () => {
  const mail = (id: string, de: string, asunto: string, fecha: string): Mail => ({
    id,
    hiloId: id,
    de,
    asunto,
    fecha: new Date(fecha),
    extracto: "",
    cuerpoTexto: "",
    carpetas: ["INBOX"],
  });

  test("muestra remitente, asunto y hora en la zona del usuario", () => {
    render(
      <ListaMails
        zonaHoraria="America/Argentina/Buenos_Aires"
        mails={[mail("1", "Ana Pérez <ana@empresa.com>", "Factura", "2026-12-07T12:30:00Z")]}
      />,
    );

    const fila = screen.getByRole("listitem");
    expect(within(fila).getByText("Ana Pérez")).toBeDefined();
    expect(within(fila).getByText("Factura")).toBeDefined();
    // 12:30 UTC = 09:30 en Buenos Aires.
    expect(within(fila).getByText(/09:30/)).toBeDefined();
  });

  test("sin mails lo dice en vez de mostrar una lista vacía", () => {
    render(<ListaMails mails={[]} zonaHoraria="UTC" />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText(/No te llegaron mails/)).toBeDefined();
  });
});
