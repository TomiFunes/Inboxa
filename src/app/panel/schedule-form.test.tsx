import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { textsFor } from "@/lib/i18n/texts";
import { ScheduleForm } from "./schedule-form";

const s = textsFor("en").schedule;
const texts = {
  workStartTime: s.workStartTime,
  timeZone: s.timeZone,
  save: s.save,
  saving: s.saving,
  saved: s.saved,
  browserZone: s.browserZone,
  useBrowserZone: s.useBrowserZone,
};
const options = [
  { value: "America/Buenos_Aires", label: "(UTC−03:00) Buenos Aires" },
  { value: "Europe/Madrid", label: "(UTC+01:00) Madrid" },
];
const action = vi.fn();

function form(detectZone: () => string) {
  return (
    <ScheduleForm
      action={action}
      workStartTime="09:00"
      options={options}
      selected="America/Buenos_Aires"
      texts={texts}
      detectZone={detectZone}
    />
  );
}

describe("ScheduleForm: the browser's time zone", () => {
  test("is offered when it differs, and Use it selects it", () => {
    render(form(() => "Europe/Madrid"));
    expect(screen.getByText("(UTC+01:00) Madrid", { selector: "strong" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: texts.useBrowserZone }));
    expect((screen.getByLabelText(texts.timeZone) as HTMLSelectElement).value).toBe("Europe/Madrid");
    // Chosen: nothing left to suggest.
    expect(screen.queryByRole("button", { name: texts.useBrowserZone })).toBeNull();
  });

  test("is not offered when the browser is already on the selected zone", () => {
    render(form(() => "America/Buenos_Aires"));
    expect(screen.queryByRole("button", { name: texts.useBrowserZone })).toBeNull();
  });

  test("is not offered when the browser's zone is not in the list", () => {
    render(form(() => "Asia/Tokyo"));
    expect(screen.queryByRole("button", { name: texts.useBrowserZone })).toBeNull();
  });

  test("is not in the server HTML: it appears only in the browser", () => {
    const html = renderToString(form(() => "Europe/Madrid"));
    expect(html).not.toContain(texts.useBrowserZone);
    expect(html).toContain("(UTC−03:00) Buenos Aires");
  });
});
