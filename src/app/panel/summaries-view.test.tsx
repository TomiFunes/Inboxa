import { describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import type { SummaryContent, StoredSummary } from "@/lib/summary/store";
import { SummariesView } from "./summaries-view";

const en = textsFor("en");
const es = textsFor("es");

const content = (sender = "Ana López", urgent = 1): SummaryContent => ({
  actionRequired: Array.from({ length: urgent }, (_, i) => ({
    mailId: `m${i}`,
    sender,
    subject: "Presupuesto",
    ask: "approve the budget",
    deadline: "Friday",
    folder: "requiere_accion" as const,
    link: `https://mail.google.com/mail/#all/h${i}`,
  })),
  toReply: [],
  sorted: { notificaciones: 14 },
  uncertain: [],
});

const summary = (id: string, date: string, c = content()): StoredSummary => ({
  id,
  date,
  content: c,
  createdAt: new Date(`${date}T12:00:00Z`),
});

describe("VistaResumenes", () => {
  test("sin resúmenes invita a procesar", () => {
    render(<SummariesView summaries={[]} language="en" texts={en} />);
    expect(screen.getByText(en.summary.noSummaries)).toBeDefined();
  });

  test("muestra el último completo, con sus secciones y enlaces", () => {
    render(
      <SummariesView
        summaries={[summary("r3", "2026-12-08"), summary("r2", "2026-12-07"), summary("r1", "2026-12-06")]}
        language="en"
        texts={en}
      />,
    );

    const latest = screen.getByRole("region", { name: en.summary.latest });
    expect(within(latest).getByText(en.summary.actionRequired)).toBeDefined();
    expect(within(latest).getByText("Ana López — approve the budget (Friday)")).toBeDefined();
    const open = within(latest).getByRole("link", { name: en.summary.open });
    expect(open.getAttribute("href")).toBe("https://mail.google.com/mail/#all/h0");
    expect(within(latest).getByText("14 Notifications")).toBeDefined();
  });

  test("el historial lista los anteriores, desplegables", () => {
    const { container } = render(
      <SummariesView
        summaries={[
          summary("r3", "2026-12-08"),
          summary("r2", "2026-12-07", content("Ana López", 2)),
          summary("r1", "2026-12-06", content("Ana López", 0)),
        ]}
        language="en"
        texts={en}
      />,
    );

    const history = screen.getByRole("region", { name: en.summary.history });
    const details = container.querySelectorAll("details");
    expect(details).toHaveLength(2);
    expect(within(history).getByText(/Dec 7/)).toBeDefined();
    expect(within(history).getByText(/2 to act on/)).toBeDefined();
    expect(within(history).getByText(/nothing urgent/)).toBeDefined();
  });

  test("con un solo resumen no muestra historial", () => {
    render(<SummariesView summaries={[summary("r1", "2026-12-08")]} language="en" texts={en} />);
    expect(screen.queryByRole("region", { name: en.summary.history })).toBeNull();
  });

  test("lo que viene del mail se muestra como texto, nunca como HTML", () => {
    const { container } = render(
      <SummariesView
        summaries={[summary("r1", "2026-12-08", content("<b>x</b>"))]}
        language="en"
        texts={en}
      />,
    );
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText(/<b>x<\/b>/)).toBeDefined();
  });

  test("en español, los títulos salen en español", () => {
    render(<SummariesView summaries={[summary("r1", "2026-12-08")]} language="es" texts={es} />);
    expect(screen.getByRole("region", { name: es.summary.latest })).toBeDefined();
    expect(screen.getByText(es.summary.actionRequired)).toBeDefined();
  });
});
