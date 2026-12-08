import { describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { textosDe } from "@/lib/idioma/textos";
import type { ContenidoResumen, ResumenGuardado } from "@/lib/resumen/almacen";
import { VistaResumenes } from "./vista-resumenes";

const en = textosDe("en");
const es = textosDe("es");

const contenido = (remitente = "Ana López", urgentes = 1): ContenidoResumen => ({
  requiereAccion: Array.from({ length: urgentes }, (_, i) => ({
    mailId: `m${i}`,
    remitente,
    asunto: "Presupuesto",
    quePide: "approve the budget",
    plazo: "Friday",
    carpeta: "requiere_accion" as const,
    enlace: `https://mail.google.com/mail/#all/h${i}`,
  })),
  porResponder: [],
  ordenados: { notificaciones: 14 },
  dudosos: [],
});

const resumen = (id: string, fecha: string, c = contenido()): ResumenGuardado => ({
  id,
  fecha,
  contenido: c,
  creadoEn: new Date(`${fecha}T12:00:00Z`),
});

describe("VistaResumenes", () => {
  test("sin resúmenes invita a procesar", () => {
    render(<VistaResumenes resumenes={[]} idioma="en" textos={en} />);
    expect(screen.getByText(en.resumen.sinResumenes)).toBeDefined();
  });

  test("muestra el último completo, con sus secciones y enlaces", () => {
    render(
      <VistaResumenes
        resumenes={[resumen("r3", "2026-12-08"), resumen("r2", "2026-12-07"), resumen("r1", "2026-12-06")]}
        idioma="en"
        textos={en}
      />,
    );

    const ultimo = screen.getByRole("region", { name: en.resumen.ultimo });
    expect(within(ultimo).getByText(en.resumen.requiereAccion)).toBeDefined();
    expect(within(ultimo).getByText("Ana López — approve the budget (Friday)")).toBeDefined();
    const abrir = within(ultimo).getByRole("link", { name: en.resumen.abrir });
    expect(abrir.getAttribute("href")).toBe("https://mail.google.com/mail/#all/h0");
    expect(within(ultimo).getByText("14 Notifications")).toBeDefined();
  });

  test("el historial lista los anteriores, desplegables", () => {
    const { container } = render(
      <VistaResumenes
        resumenes={[
          resumen("r3", "2026-12-08"),
          resumen("r2", "2026-12-07", contenido("Ana López", 2)),
          resumen("r1", "2026-12-06", contenido("Ana López", 0)),
        ]}
        idioma="en"
        textos={en}
      />,
    );

    const historial = screen.getByRole("region", { name: en.resumen.historial });
    const detalles = container.querySelectorAll("details");
    expect(detalles).toHaveLength(2);
    expect(within(historial).getByText(/Dec 7/)).toBeDefined();
    expect(within(historial).getByText(/2 to act on/)).toBeDefined();
    expect(within(historial).getByText(/nothing urgent/)).toBeDefined();
  });

  test("con un solo resumen no muestra historial", () => {
    render(<VistaResumenes resumenes={[resumen("r1", "2026-12-08")]} idioma="en" textos={en} />);
    expect(screen.queryByRole("region", { name: en.resumen.historial })).toBeNull();
  });

  test("lo que viene del mail se muestra como texto, nunca como HTML", () => {
    const { container } = render(
      <VistaResumenes
        resumenes={[resumen("r1", "2026-12-08", contenido("<b>x</b>"))]}
        idioma="en"
        textos={en}
      />,
    );
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText(/<b>x<\/b>/)).toBeDefined();
  });

  test("en español, los títulos salen en español", () => {
    render(<VistaResumenes resumenes={[resumen("r1", "2026-12-08")]} idioma="es" textos={es} />);
    expect(screen.getByRole("region", { name: es.resumen.ultimo })).toBeDefined();
    expect(screen.getByText(es.resumen.requiereAccion)).toBeDefined();
  });
});
