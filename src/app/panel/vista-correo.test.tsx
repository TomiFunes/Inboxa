import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { PERMISO_GMAIL } from "@/lib/auth/permisos";
import type { Mail } from "@/lib/correo/tipos";
import { textosDe } from "@/lib/idioma/textos";
import { ConectarGmail, ListaMails, nombreRemitente } from "./vista-correo";

const linkSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/cliente", () => ({ authCliente: { linkSocial } }));

const en = textosDe("en");
const es = textosDe("es");

beforeEach(() => {
  linkSocial.mockReset();
});

describe("nombreRemitente", () => {
  test.each([
    ["Ana Pérez <ana@empresa.com>", "Ana Pérez"],
    ['"Pérez, Ana" <ana@empresa.com>', "Pérez, Ana"],
    ["<avisos@banco.com>", "avisos@banco.com"],
    ["avisos@banco.com", "avisos@banco.com"],
    ["", "(unknown sender)"],
  ])("%s → %s", (de, esperado) => {
    expect(nombreRemitente(de, en.correo.remitenteDesconocido)).toBe(esperado);
  });
});

describe("ConectarGmail", () => {
  test("invita a conectar y pide el permiso de Gmail sobre la cuenta de Google", () => {
    linkSocial.mockReturnValue(new Promise(() => {}));
    render(<ConectarGmail textos={en} />);

    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: en.correo.conectarGmail }));

    expect(linkSocial).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        scopes: [PERMISO_GMAIL],
        callbackURL: "/panel",
      }),
    );
  });

  test("si se perdió el acceso, avisa y ofrece reconectar", () => {
    render(<ConectarGmail motivo="reconectar" textos={en} />);
    expect(screen.getByRole("alert").textContent).toBe(en.correo.avisoReconectar);
    expect(screen.getByRole("button", { name: en.correo.reconectarGmail })).toBeDefined();
  });

  test("aclara que Inboxa nunca envía ni borra", () => {
    render(<ConectarGmail textos={en} />);
    expect(screen.getByText(en.correo.permisos)).toBeDefined();
  });

  test("en español muestra los textos en español", () => {
    render(<ConectarGmail motivo="reconectar" textos={es} />);
    expect(screen.getByRole("alert").textContent).toMatch(/Perdimos el acceso/);
    expect(screen.getByRole("button", { name: "Volver a conectar Gmail" })).toBeDefined();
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
    enlace: `https://correo.test/${id}`,
  });
  const unMail = [mail("1", "Ana Pérez <ana@empresa.com>", "Factura", "2026-12-07T12:30:00Z")];

  /** El mismo formato que debería usar la vista, armado aparte. */
  function horaEsperada(locale: string) {
    return new Intl.DateTimeFormat(locale, {
      timeZone: "America/Argentina/Buenos_Aires",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date("2026-12-07T12:30:00Z"));
  }

  test("muestra remitente, asunto y hora en la zona del usuario", () => {
    render(
      <ListaMails
        zonaHoraria="America/Argentina/Buenos_Aires"
        idioma="en"
        textos={en.correo}
        mails={unMail}
      />,
    );

    const fila = screen.getByRole("listitem");
    expect(within(fila).getByText("Ana Pérez")).toBeDefined();
    expect(within(fila).getByText("Factura")).toBeDefined();
    // 12:30 UTC = 09:30 en Buenos Aires, con formato estadounidense.
    expect(within(fila).getByText(horaEsperada("en-US"))).toBeDefined();
    expect(screen.getByRole("heading", { name: en.correo.ultimosMails })).toBeDefined();
  });

  test("en español usa el formato de fecha argentino", () => {
    render(
      <ListaMails
        zonaHoraria="America/Argentina/Buenos_Aires"
        idioma="es"
        textos={es.correo}
        mails={unMail}
      />,
    );
    expect(screen.getByText(horaEsperada("es-AR"))).toBeDefined();
    expect(horaEsperada("es-AR")).not.toBe(horaEsperada("en-US"));
  });

  test("sin mails lo dice en vez de mostrar una lista vacía", () => {
    render(<ListaMails mails={[]} zonaHoraria="UTC" idioma="en" textos={en.correo} />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText(en.correo.sinMails)).toBeDefined();
  });
});
