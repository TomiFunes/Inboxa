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

describe("displaySender", () => {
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

describe("ConnectGmail", () => {
  test("invites to connect and asks for the Gmail permission on the Google account", () => {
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

  test("if access was lost, warns and offers to reconnect", () => {
    render(<ConnectGmail reason="reconnect" texts={en} />);
    expect(screen.getByRole("alert").textContent).toBe(en.mail.reconnectNotice);
    expect(screen.getByRole("button", { name: en.mail.reconnectGmail })).toBeDefined();
    // Why it happens: in Google's testing mode the access lasts 7 days.
    expect(
      screen.getByText("While Inboxa is in Google's testing mode, Gmail access expires after 7 days."),
    ).toBeDefined();
  });

  test("makes clear that Inboxa never sends or deletes", () => {
    render(<ConnectGmail texts={en} />);
    expect(screen.getByText(en.mail.permissions)).toBeDefined();
  });

  test("in Spanish it shows the texts in Spanish", () => {
    render(<ConnectGmail reason="reconnect" texts={es} />);
    expect(screen.getByRole("alert").textContent).toMatch(/Perdimos el acceso/);
    expect(screen.getByRole("button", { name: "Volver a conectar Gmail" })).toBeDefined();
    expect(screen.getByText(/vence a los 7 días/)).toBeDefined();
  });
});

describe("MailList", () => {
  const mail = (id: string, from: string, subject: string, date: string): Mail => ({
    id,
    threadId: id,
    from,
    subject,
    date: new Date(date),
    snippet: "",
    bodyText: "",
    folders: ["INBOX"],
    link: `https://mail.test/${id}`,
  });
  const oneMail = [mail("1", "Ana Pérez <ana@empresa.com>", "Factura", "2026-12-07T12:30:00Z")];

  /** The same format the view should use, built separately. */
  function expectedTime(locale: string) {
    return new Intl.DateTimeFormat(locale, {
      timeZone: "America/Argentina/Buenos_Aires",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date("2026-12-07T12:30:00Z"));
  }

  test("shows sender, subject and time in the user's time zone", () => {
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
    // 12:30 UTC = 09:30 in Buenos Aires, in US format.
    expect(within(row).getByText(expectedTime("en-US"))).toBeDefined();
    expect(screen.getByRole("heading", { name: en.mail.latestMails })).toBeDefined();
  });

  test("in Spanish it uses the Argentine date format", () => {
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

  test("a time zone Intl rejects (stored before validation) does not break the list", () => {
    render(<MailList timeZone="Mars/Base" language="en" texts={en.mail} mails={oneMail} />);
    expect(screen.getByText("Factura")).toBeDefined();
  });

  test("with no emails it says so instead of showing an empty list", () => {
    render(<MailList mails={[]} timeZone="UTC" language="en" texts={en.mail} />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText(en.mail.noMails)).toBeDefined();
  });
});
