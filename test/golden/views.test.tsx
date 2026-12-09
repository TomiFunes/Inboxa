// Golden: the HTML of every synchronous view, in both languages. Case markers
// are fixed English labels so renaming a component does not change the file.
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { Skeleton } from "@/app/skeleton";
import { LoginView, LoginErrorNotice } from "@/app/login/login-view";
import { ProcessButton } from "@/app/panel/process-button";
import { AddSenderForm } from "@/app/panel/sender-form";
import { ConnectGmail, MailList } from "@/app/panel/mail-view";
import { PanelView } from "@/app/panel/panel-view";
import { SendersView } from "@/app/panel/senders-view";
import { SummariesView } from "@/app/panel/summaries-view";
import { LanguageSelector } from "@/app/language-selector";
import { HomeView } from "@/app/home-view";
import { textsFor } from "@/lib/i18n/texts";
import { sampleMail, STORED_SUMMARIES } from "./fixtures";

vi.mock("@/lib/auth/client", () => ({
  authClient: { signIn: { social: vi.fn() }, signOut: vi.fn(), linkSocial: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

const addSender = async () => ({ status: "ok" as const });
const removeSender = async () => {};

it.each(["en", "es"] as const)("views (%s)", async (language) => {
  const t = textsFor(language);
  const zone = "America/Argentina/Buenos_Aires";
  const cases: [string, ReactNode][] = [
    ["home", <HomeView key="x" texts={t.home} />],
    [
      "login with error",
      <LoginView key="x" texts={t.login}>
        <LoginErrorNotice text={t.login.googleError} />
      </LoginView>,
    ],
    ["panel", <PanelView key="x" name="Ana" workStartTime="08:30" texts={t.panel} />],
    ["connect gmail: new", <ConnectGmail key="x" reason="nuevo" texts={t} />],
    ["connect gmail: reconnect", <ConnectGmail key="x" reason="reconectar" texts={t} />],
    ["connect gmail: error", <ConnectGmail key="x" reason="error" texts={t} />],
    ["mail list: empty", <MailList key="x" mails={[]} timeZone={zone} language={language} texts={t.mail} />],
    [
      "mail list: two mails",
      <MailList
        key="x"
        mails={[sampleMail(), sampleMail({ id: "m2", threadId: "t2", from: "avisos@ejemplo.com", subject: "Tu pedido" })]}
        timeZone={zone}
        language={language}
        texts={t.mail}
      />,
    ],
    [
      "senders: empty",
      <SendersView key="x" senders={[]} texts={t.senders} add={addSender} remove={removeSender} />,
    ],
    [
      "senders: two",
      <SendersView
        key="x"
        senders={[
          { id: "s1", email: "ana@ejemplo.com" },
          { id: "s2", email: "juan@ejemplo.com" },
        ]}
        texts={t.senders}
        add={addSender}
        remove={removeSender}
      />,
    ],
    ["summaries: empty", <SummariesView key="x" summaries={[]} language={language} texts={t} />],
    ["summaries: latest and history", <SummariesView key="x" summaries={STORED_SUMMARIES} language={language} texts={t} />],
    [
      "process button",
      <ProcessButton
        key="x"
        action={async () => ({ status: "ok", message: "done" })}
        text={t.processNow.button}
        processingText={t.processNow.processing}
        reconnectNotice={<ConnectGmail reason="reconectar" texts={t} />}
      />,
    ],
    [
      "sender form",
      <AddSenderForm
        key="x"
        action={addSender}
        placeholder={t.senders.placeholder}
        text={t.senders.add}
        addingText={t.senders.adding}
      />,
    ],
    ["skeleton: page", <Skeleton key="x" />],
    ["skeleton: block", <Skeleton key="x" variant="bloque" />],
    [
      "language selector",
      <LanguageSelector
        key="x"
        current={language}
        label={t.selector.label}
        names={t.selector.names}
        action={async () => {}}
      />,
    ],
  ];

  const html: string[] = [];
  cases.forEach(([label, element], i) => {
    const { container } = render(element);
    html.push(`<!-- ${String(i + 1).padStart(2, "0")} ${label} -->\n${container.innerHTML}`);
    cleanup();
  });
  await expect(html.join("\n") + "\n").toMatchFileSnapshot(`./snapshots/views.${language}.html`);
});
