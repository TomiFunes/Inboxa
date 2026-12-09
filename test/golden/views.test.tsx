// Golden: the HTML of every synchronous view, in both languages. Case markers
// are fixed English labels so renaming a component does not change the file.
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { Esqueleto } from "@/app/esqueleto";
import { VistaLogin, AvisoErrorLogin } from "@/app/login/vista-login";
import { BotonProcesar } from "@/app/panel/boton-procesar";
import { FormularioRemitente } from "@/app/panel/formulario-remitente";
import { ConectarGmail, ListaMails } from "@/app/panel/vista-correo";
import { VistaPanel } from "@/app/panel/vista-panel";
import { VistaRemitentes } from "@/app/panel/vista-remitentes";
import { VistaResumenes } from "@/app/panel/vista-resumenes";
import { SelectorIdioma } from "@/app/selector-idioma";
import { VistaInicio } from "@/app/vista-inicio";
import { textosDe } from "@/lib/idioma/textos";
import { sampleMail, STORED_SUMMARIES } from "./fixtures";

vi.mock("@/lib/auth/cliente", () => ({
  authCliente: { signIn: { social: vi.fn() }, signOut: vi.fn(), linkSocial: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

const addSender = async () => ({ estado: "ok" as const });
const removeSender = async () => {};

it.each(["en", "es"] as const)("views (%s)", async (language) => {
  const t = textosDe(language);
  const zone = "America/Argentina/Buenos_Aires";
  const cases: [string, ReactNode][] = [
    ["home", <VistaInicio key="x" textos={t.inicio} />],
    [
      "login with error",
      <VistaLogin key="x" textos={t.login}>
        <AvisoErrorLogin texto={t.login.errorGoogle} />
      </VistaLogin>,
    ],
    ["panel", <VistaPanel key="x" nombre="Ana" horaEntrada="08:30" textos={t.panel} />],
    ["connect gmail: new", <ConectarGmail key="x" motivo="nuevo" textos={t} />],
    ["connect gmail: reconnect", <ConectarGmail key="x" motivo="reconectar" textos={t} />],
    ["connect gmail: error", <ConectarGmail key="x" motivo="error" textos={t} />],
    ["mail list: empty", <ListaMails key="x" mails={[]} zonaHoraria={zone} idioma={language} textos={t.correo} />],
    [
      "mail list: two mails",
      <ListaMails
        key="x"
        mails={[sampleMail(), sampleMail({ id: "m2", hiloId: "t2", de: "avisos@ejemplo.com", asunto: "Tu pedido" })]}
        zonaHoraria={zone}
        idioma={language}
        textos={t.correo}
      />,
    ],
    [
      "senders: empty",
      <VistaRemitentes key="x" remitentes={[]} textos={t.remitentes} agregar={addSender} quitar={removeSender} />,
    ],
    [
      "senders: two",
      <VistaRemitentes
        key="x"
        remitentes={[
          { id: "s1", email: "ana@ejemplo.com" },
          { id: "s2", email: "juan@ejemplo.com" },
        ]}
        textos={t.remitentes}
        agregar={addSender}
        quitar={removeSender}
      />,
    ],
    ["summaries: empty", <VistaResumenes key="x" resumenes={[]} idioma={language} textos={t} />],
    ["summaries: latest and history", <VistaResumenes key="x" resumenes={STORED_SUMMARIES} idioma={language} textos={t} />],
    [
      "process button",
      <BotonProcesar
        key="x"
        accion={async () => ({ estado: "ok", mensaje: "done" })}
        texto={t.procesar.boton}
        textoProcesando={t.procesar.procesando}
        avisoReconectar={<ConectarGmail motivo="reconectar" textos={t} />}
      />,
    ],
    [
      "sender form",
      <FormularioRemitente
        key="x"
        accion={addSender}
        placeholder={t.remitentes.placeholder}
        texto={t.remitentes.agregar}
        textoAgregando={t.remitentes.agregando}
      />,
    ],
    ["skeleton: page", <Esqueleto key="x" />],
    ["skeleton: block", <Esqueleto key="x" variante="bloque" />],
    [
      "language selector",
      <SelectorIdioma
        key="x"
        actual={language}
        etiqueta={t.selector.etiqueta}
        nombres={t.selector.nombres}
        accion={async () => {}}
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
