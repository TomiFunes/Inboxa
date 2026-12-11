import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { textsFor } from "@/lib/i18n/texts";
import { FailedRunNotice } from "./failed-run-notice";

describe("FailedRunNotice", () => {
  test.each(["config", "generic"] as const)("shows the notice for a %s failure", (kind) => {
    const text = textsFor("en").schedule.failedToday;
    render(<FailedRunNotice kind={kind} text={text} />);
    expect(screen.getByRole("status").textContent).toBe(text);
  });

  test("in Spanish", () => {
    const text = textsFor("es").schedule.failedToday;
    render(<FailedRunNotice kind="generic" text={text} />);
    expect(screen.getByRole("status").textContent).toBe(text);
  });

  test.each([null, "reconnect"] as const)("renders nothing for %s", (kind) => {
    const { container } = render(<FailedRunNotice kind={kind} text="x" />);
    expect(container.innerHTML).toBe("");
  });
});
