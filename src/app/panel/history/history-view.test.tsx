import { describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { FOLDER_KEYS } from "@/lib/processing/folders";
import type { HistoryEntry } from "@/lib/history/queries";
import { HistoryView } from "./history-view";

const en = textsFor("en");

const entry = (id: string, options: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  sender: "Ana Pérez <ana@empresa.com>",
  subject: `Subject ${id}`,
  processedAt: new Date("2026-12-14T10:00:00Z"),
  folder: "newsletters",
  confidence: "high",
  ask: "",
  deadline: null,
  moved: true,
  link: `https://mail.test/${id}`,
  ...options,
});

function renderView(props: Partial<Parameters<typeof HistoryView>[0]> = {}) {
  return render(
    <HistoryView
      days={[{ date: "2026-12-14", entries: [entry("a")] }]}
      filter={null}
      nextCursor={null}
      folders={[...FOLDER_KEYS]}
      language="en"
      texts={en}
      {...props}
    />,
  );
}

describe("HistoryView", () => {
  test("shows the day and, per email, sender, subject, folder, outcome and confidence", () => {
    renderView();
    expect(screen.getByRole("heading", { name: "Monday, December 14" })).toBeDefined();
    const row = screen.getByRole("listitem");
    expect(within(row).getByText("Ana Pérez")).toBeDefined();
    expect(within(row).getByText("Subject a")).toBeDefined();
    expect(within(row).getByText(en.folders.newsletters)).toBeDefined();
    expect(within(row).getByText(en.history.outcome.moved)).toBeDefined();
    expect(within(row).getByText(en.history.confidence.sure)).toBeDefined();
    // Each link says which email it opens and that it opens in a new tab.
    const open = within(row).getByRole("link", { name: 'Open email "Subject a" (opens in a new tab)' });
    expect(open.textContent).toBe(en.history.openEmail);
    expect(open.getAttribute("href")).toBe("https://mail.test/a");
    expect(open.getAttribute("rel")).toContain("noreferrer");
  });

  test("an email without a folder or link: No folder, untouched, no link", () => {
    renderView({
      days: [
        {
          date: "2026-12-14",
          entries: [entry("b", { folder: null, moved: false, link: null, confidence: "low" })],
        },
      ],
    });
    const row = screen.getByRole("listitem");
    expect(within(row).getByText(en.history.noFolder)).toBeDefined();
    expect(within(row).getByText(en.history.outcome.untouched)).toBeDefined();
    expect(within(row).getByText(en.history.confidence.unsure)).toBeDefined();
    expect(within(row).queryByRole("link")).toBeNull();
  });

  test("shows what the email asks for and its deadline", () => {
    renderView({
      days: [{ date: "2026-12-14", entries: [entry("c", { ask: "Approve the budget", deadline: "Friday" })] }],
    });
    expect(screen.getByText(en.history.asks("Approve the budget", "Friday"))).toBeDefined();
  });

  test("empty: says when emails will show up", () => {
    renderView({ days: [] });
    expect(screen.getByText(en.history.empty)).toBeDefined();
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  test("Show more keeps the filter", () => {
    renderView({ filter: "newsletters", nextCursor: "0190-cursor" });
    const more = screen.getByRole("link", { name: en.history.showMore });
    expect(more.getAttribute("href")).toBe("/panel/history?before=0190-cursor&folder=newsletters");
  });

  test("in the demo, Show more stays under /demo", () => {
    renderView({ nextCursor: "c1", basePath: "/demo" });
    expect(screen.getByRole("link", { name: en.history.showMore }).getAttribute("href")).toBe(
      "/demo/history?before=c1",
    );
  });

  test("the filter is a GET form with every folder and No folder", () => {
    renderView({ filter: "none" });
    const select = screen.getByLabelText(en.history.filterLabel) as HTMLSelectElement;
    expect(select.name).toBe("folder");
    expect(select.value).toBe("none");
    expect(select.options).toHaveLength(FOLDER_KEYS.length + 2);
    expect(select.form?.getAttribute("method")).toBe("get");
  });

  test("in Spanish", () => {
    renderView({ language: "es", texts: textsFor("es") });
    expect(screen.getByRole("heading", { name: "lunes, 14 de diciembre" })).toBeDefined();
    expect(screen.getByRole("link", { name: 'Abrir el mail "Subject a" (se abre en otra pestaña)' })).toBeDefined();
  });
});
