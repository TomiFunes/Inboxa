import { describe, expect, test } from "vitest";
import { render } from "@testing-library/react";
import { MorningTrack, labelAnchor, trackPercent } from "./morning-track";

describe("trackPercent", () => {
  test("positions are minutes of the day as percentages", () => {
    expect(trackPercent(0)).toBe(0);
    expect(trackPercent(510)).toBe(35.42);
    expect(trackPercent(1440)).toBe(100);
  });
});

describe("labelAnchor", () => {
  test("labels past 70% anchor to the right so they do not overflow", () => {
    expect(labelAnchor(0)).toBe("start");
    expect(labelAnchor(70)).toBe("start");
    expect(labelAnchor(trackPercent(1430))).toBe("end");
  });
});

describe("MorningTrack", () => {
  test("draws the run and start labels, hidden from screen readers", () => {
    const { container } = render(
      <MorningTrack runMinutes={510} startMinutes={540} state="pending" startLabel="Your day" />,
    );
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    expect(container.textContent).toContain("Inboxa 08:30");
    expect(container.textContent).toContain("Your day 09:00");
    expect(container.querySelector('[data-mark="run"]')).not.toBeNull();
    expect(container.querySelector('[data-mark="start"]')).not.toBeNull();
  });

  test("a run at 00:00 keeps its dot inside the line", () => {
    const { container } = render(
      <MorningTrack runMinutes={0} startMinutes={10} state="done" startLabel="Your day" />,
    );
    const dot = container.querySelector('[data-mark="run"]') as HTMLElement;
    expect(dot.getAttribute("style")).toContain("clamp(");
  });

  test("marks now only when it is given", () => {
    const { container, rerender } = render(
      <MorningTrack runMinutes={510} startMinutes={540} state="done" startLabel="Your day" />,
    );
    expect(container.querySelector('[data-mark="now"]')).toBeNull();
    rerender(
      <MorningTrack runMinutes={510} startMinutes={540} nowMinutes={600} state="done" startLabel="Your day" />,
    );
    expect(container.querySelector('[data-mark="now"]')).not.toBeNull();
  });

  test("a start at 23:50 anchors its label to the right edge", () => {
    const { container } = render(
      <MorningTrack runMinutes={1400} startMinutes={1430} state="pending" startLabel="Your day" />,
    );
    const label = container.querySelector<HTMLElement>('[data-label="start"]');
    expect(label?.style.right).toBe("0.69%");
    expect(label?.style.left).toBe("");
  });
});
