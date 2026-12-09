import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { GMAIL_SCOPE } from "@/lib/auth/scopes";
import type { Mail } from "@/lib/mail/types";
import { textsFor } from "@/lib/i18n/texts";
import { ConnectGmail, MailList, displaySender } from "./mail-view";

const linkSocial = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/client", () => ({ authClient: { linkSocial } }));

const en = textsFor("en");
const es = textsFor("es");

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
  ])("%s → %s", (from, expected) => {
    expect(displaySender(from, en.mail.unknownSender)).toBe(expected);
  });
});

describe("ConectarGmail", () => {
  test("invita a conectar y pide el permiso de Gmail sobre la cuenta de Google", () => {
    linkSocial.mockReturnValue(new Promise(() => {}));
    render(<ConnectGmail texts={en} />);

    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: en.mail.connectGmail }));

    expect(linkSocial).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        scopes: [GMAIL_SCOPE],
        callbackURL: "/panel",
      }),
    );
  });

  test("si se perdió el acceso, avisa y ofrece reconectar", () => {
    render(<ConnectGmail reason="reconectar" texts={en} />);
    expect(screen.getByRole("alert").textContent).toBe(en.mail.reconnectNotice);
    expect(screen.getByRole("button", { name: en.mail.reconnectGmail })).toBeDefined();
  });

  test("aclara que Inboxa nunca envía ni borra", () => {
    render(<ConnectGmail texts={en} />);
    expect(screen.getByText(en.mail.permissions)).toBeDefined();
  });

  test("en español muestra los textos en español", () => {
    render(<ConnectGmail reason="reconectar" texts={es} />);
    expect(screen.getByRole("alert").textContent).toMatch(/Perdimos el acceso/);
    expect(screen.getByRole("button", { name: "Volver a conectar Gmail" })).toBeDefined();
  });
});

describe("ListaMails", () => {
  const mail = (id: string, from: string, subject: string, date: string): Mail => ({
    id,
    threadId: id,
    from,
    subject,
    date: new Date(date),
    snippet: "",
    bodyText: "",
    folders: ["INBOX"],
    link: `https://correo.test/${id}`,
  });
  const oneMail = [mail("1", "Ana Pérez <ana@empresa.com>", "Factura", "2026-12-07T12:30:00Z")];

  /** El mismo formato que debería usar la vista, armado aparte. */
  function expectedTime(locale: string) {
    return new Intl.DateTimeFormat(locale, {
      timeZone: "America/Argentina/Buenos_Aires",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date("2026-12-07T12:30:00Z"));
  }

  test("muestra remitente, asunto y hora en la zona del usuario", () => {
    render(
      <MailList
        timeZone="America/Argentina/Buenos_Aires"
        language="en"
        texts={en.mail}
        mails={oneMail}
      />,
    );

    const row = screen.getByRole("listitem");
    expect(within(row).getByText("Ana Pérez")).toBeDefined();
    expect(within(row).getByText("Factura")).toBeDefined();
    // 12:30 UTC = 09:30 en Buenos Aires, con formato estadounidense.
    expect(within(row).getByText(expectedTime("en-US"))).toBeDefined();
    expect(screen.getByRole("heading", { name: en.mail.latestMails })).toBeDefined();
  });

  test("en español usa el formato de fecha argentino", () => {
    render(
      <MailList
        timeZone="America/Argentina/Buenos_Aires"
        language="es"
        texts={es.mail}
        mails={oneMail}
      />,
    );
    expect(screen.getByText(expectedTime("es-AR"))).toBeDefined();
    expect(expectedTime("es-AR")).not.toBe(expectedTime("en-US"));
  });

  test("sin mails lo dice en vez de mostrar una lista vacía", () => {
    render(<MailList mails={[]} timeZone="UTC" language="en" texts={en.mail} />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText(en.mail.noMails)).toBeDefined();
  });
});
