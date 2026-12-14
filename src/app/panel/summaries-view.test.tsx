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
    folder: "action_required" as const,
    link: `https://mail.google.com/mail/#all/h${i}`,
  })),
  toReply: [],
  sorted: { notifications: 14 },
  uncertain: [],
});

const summary = (id: string, date: string, c = content()): StoredSummary => ({
  id,
  date,
  content: c,
  createdAt: new Date(`${date}T12:00:00Z`),
});

describe("SummariesView", () => {
  test("with no summaries it invites to process", () => {
    render(<SummariesView summaries={[]} language="en" texts={en} />);
    expect(screen.getByText(en.summary.noSummaries)).toBeDefined();
  });

  test("the folder counts are separated by commas, not dots", () => {
    const c = { ...content(), sorted: { notifications: 14, newsletters: 9 } };
    render(<SummariesView summaries={[summary("r1", "2026-12-08", c)]} language="en" texts={en} />);
    expect(screen.getByText("14 Notifications, 9 Newsletters & promotions")).toBeDefined();
  });

  test("shows the latest one in full, with its sections and links", () => {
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

  test("the history lists the previous ones, collapsible", () => {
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
    // Date and count are separate pieces, not one string joined with a middle dot.
    expect(history.textContent).not.toContain("·");
  });

  test("with a single summary it shows no history", () => {
    render(<SummariesView summaries={[summary("r1", "2026-12-08")]} language="en" texts={en} />);
    expect(screen.queryByRole("region", { name: en.summary.history })).toBeNull();
  });

  test("whatever comes from the email is shown as text, never as HTML", () => {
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

  test("in Spanish, the titles are in Spanish", () => {
    render(<SummariesView summaries={[summary("r1", "2026-12-08")]} language="es" texts={es} />);
    expect(screen.getByRole("region", { name: es.summary.latest })).toBeDefined();
    expect(screen.getByText(es.summary.actionRequired)).toBeDefined();
  });
});
