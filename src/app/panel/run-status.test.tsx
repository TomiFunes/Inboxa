import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { RunStatus } from "./run-status";

const en = textsFor("en").runStatus;
const clock = { runMinutes: 510, startMinutes: 540, nowMinutes: 600 };

describe("RunStatus", () => {
  test("done: when it sorted today, and the next run", () => {
    render(<RunStatus state={{ kind: "done", at: "08:31", ...clock }} texts={en} />);
    expect(screen.getByText(en.doneToday("08:31"))).toBeDefined();
    expect(screen.getByText(en.nextTomorrow("08:30"))).toBeDefined();
  });

  test("failed (generic) is a warning with the way out", () => {
    render(<RunStatus state={{ kind: "failed", failureKind: "generic", ...clock }} texts={en} />);
    expect(screen.getByRole("status").textContent).toBe(en.failed);
    expect(screen.getByText(en.nextTomorrow("08:30"))).toBeDefined();
  });

  test("failed (reconnect) says it couldn't access Gmail", () => {
    render(<RunStatus state={{ kind: "failed", failureKind: "reconnect", ...clock }} texts={en} />);
    expect(screen.getByRole("status").textContent).toBe(en.failedReconnect);
  });

  test("running, with the next run", () => {
    render(<RunStatus state={{ kind: "running", ...clock }} texts={en} />);
    expect(screen.getByText(en.running)).toBeDefined();
    expect(screen.getByText(en.nextTomorrow("08:30"))).toBeDefined();
  });

  test("later: today from the run time, with no next line", () => {
    render(<RunStatus state={{ kind: "later", ...clock, nowMinutes: 420 }} texts={en} />);
    expect(screen.getByText(en.later("08:30"))).toBeDefined();
    expect(screen.queryByText(en.nextTomorrow("08:30"))).toBeNull();
  });

  test("soon, with no next line", () => {
    render(<RunStatus state={{ kind: "soon", ...clock, nowMinutes: 520 }} texts={en} />);
    expect(screen.getByText(en.soon)).toBeDefined();
    expect(screen.queryByText(en.nextTomorrow("08:30"))).toBeNull();
  });

  test("invalid asks to check Settings and draws no track", () => {
    const { container } = render(<RunStatus state={{ kind: "invalid" }} texts={en} />);
    expect(screen.getByRole("status").textContent).toBe(en.invalid);
    expect(container.querySelector('[data-mark="run"]')).toBeNull();
  });

  test("draws the morning track with the user's times and now", () => {
    const { container } = render(
      <RunStatus state={{ kind: "done", at: "08:31", ...clock }} texts={en} />,
    );
    expect(container.textContent).toContain(`${en.trackStart} 09:00`);
    expect(container.querySelector('[data-mark="now"]')).not.toBeNull();
  });

  test("in Spanish", () => {
    render(
      <RunStatus state={{ kind: "done", at: "08:31", ...clock }} texts={textsFor("es").runStatus} />,
    );
    expect(screen.getByText("Inboxa ordenó tu bandeja hoy a las 08:31.")).toBeDefined();
    expect(screen.getByText("Próxima corrida: mañana desde las 08:30.")).toBeDefined();
  });
});
