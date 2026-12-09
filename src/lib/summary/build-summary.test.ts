import { describe, expect, test } from "vitest";
import type { SummaryContent, SummaryLine } from "./store";
import { buildSummary, summariesLabelName } from "./build-summary";

const line = (options: Partial<SummaryLine> = {}): SummaryLine => ({
  mailId: "m1",
  sender: "Ana López",
  subject: "Presupuesto Q1",
  ask: "approve the budget",
  deadline: "Friday",
  folder: "action_required",
  link: "https://mail.google.com/mail/?authuser=yo%40x.com#all/h1",
  ...options,
});

const content = (c: Partial<SummaryContent> = {}): SummaryContent => ({
  actionRequired: [],
  toReply: [],
  sorted: {},
  uncertain: [],
  ...c,
});

describe("buildSummary", () => {
  test("in English: subject with the count and the date, and the line with its link", () => {
    const r = buildSummary(content({ actionRequired: [line()] }), "en", "2026-12-08");

    expect(r.subject).toBe("Inboxa — 1 to act on today · Dec 8");
    expect(r.text).toContain("Requires action today");
    expect(r.text).toContain("Ana López — approve the budget (Friday)");
    expect(r.text).toContain(line().link);
  });

  test("without a deadline, the line has no parentheses", () => {
    const r = buildSummary(content({ actionRequired: [line({ deadline: null })] }), "en", "2026-12-08");
    expect(r.text).toContain("Ana López — approve the budget\n");
  });

  test("if it asks for nothing specific, the line uses the subject", () => {
    const r = buildSummary(content({ uncertain: [line({ ask: "", deadline: null })] }), "en", "2026-12-08");
    expect(r.text).toContain("Ana López — Presupuesto Q1");
  });

  test("in Spanish: subject and titles in Spanish", () => {
    const r = buildSummary(
      content({ actionRequired: [line(), line({ mailId: "m2" })] }),
      "es",
      "2026-12-08",
    );
    const date = new Intl.DateTimeFormat("es-AR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date("2026-12-08T12:00:00Z"));

    expect(r.subject).toBe(`Inboxa — 2 para hacer hoy · ${date}`);
    expect(r.text).toContain("Requiere acción hoy");
  });

  test("with nothing urgent: a subject and a single line that say so", () => {
    const r = buildSummary(content({ sorted: { notifications: 3 } }), "en", "2026-12-08");

    expect(r.subject).toBe("Inboxa — nothing urgent · Dec 8");
    expect(r.text).toContain("Nothing urgent today.");
    expect(r.html).toContain("Nothing urgent today.");
  });

  test("empty sections do not show up", () => {
    const r = buildSummary(content({ actionRequired: [line()] }), "en", "2026-12-08");
    expect(r.text).not.toContain("Not sure");
    expect(r.text).not.toContain("To reply");
    expect(r.text).not.toContain("Nothing urgent");
  });

  test("what was sorted only shows counts with each folder's name", () => {
    const r = buildSummary(
      content({ sorted: { newsletters: 9, notifications: 14 } }),
      "en",
      "2026-12-08",
    );
    // In folder order, not in the object's order.
    expect(r.text).toContain("14 Notifications · 9 Newsletters & promotions");
  });

  test("the HTML escapes whatever comes from the emails: no HTML can be injected", () => {
    const r = buildSummary(
      content({
        actionRequired: [
          line({
            sender: '<a href="http://malo">Gana</a>',
            ask: '"><script>x</script>',
          }),
        ],
      }),
      "en",
      "2026-12-08",
    );

    expect(r.html).not.toContain("<script");
    expect(r.html).not.toContain('href="http://malo"');
    expect(r.html).toContain("&lt;script&gt;");
  });

  test("the HTML has one link per line and only inline styles", () => {
    const r = buildSummary(content({ actionRequired: [line()] }), "en", "2026-12-08");

    expect(r.html).toContain(
      '<a href="https://mail.google.com/mail/?authuser=yo%40x.com#all/h1"',
    );
    expect(r.html).toContain(">open</a>");
    expect(r.html).not.toContain("<style");
  });
});

test("summariesLabelName is in the profile language", () => {
  expect(summariesLabelName("es")).toBe("Inboxa/Resúmenes");
  expect(summariesLabelName("en")).toBe("Inboxa/Summaries");
});
