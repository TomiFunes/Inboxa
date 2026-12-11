import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { textsFor } from "@/lib/i18n/texts";
import { ScheduleView } from "./schedule-view";

// Built on the server by zoneChoice (tested in src/lib/schedule/zones.test.ts).
const OPTIONS = [
  { value: "America/Buenos_Aires", label: "(UTC−03:00) Buenos Aires" },
  { value: "UTC", label: "(UTC+00:00) UTC" },
  { value: "Europe/Madrid", label: "(UTC+01:00) Madrid" },
];
const save = vi.fn();

describe("ScheduleView", () => {
  test("shows the current time and selected zone", () => {
    const texts = textsFor("en").schedule;
    render(
      <ScheduleView
        workStartTime="08:15"
        options={OPTIONS}
        selected="Europe/Madrid"
        texts={texts}
        save={save}
      />,
    );
    expect(screen.getByRole("heading", { name: texts.title })).toBeTruthy();
    expect((screen.getByLabelText(texts.workStartTime) as HTMLInputElement).value).toBe("08:15");
    expect((screen.getByLabelText(texts.timeZone) as HTMLSelectElement).value).toBe("Europe/Madrid");
    expect(screen.getByText(texts.help)).toBeTruthy();
    expect(screen.getByRole("button", { name: texts.save })).toBeTruthy();
  });

  test("labels each zone with its offset", () => {
    const texts = textsFor("en").schedule;
    render(
      <ScheduleView workStartTime="09:00" options={OPTIONS} selected="UTC" texts={texts} save={save} />,
    );
    expect(screen.getByRole("option", { name: "(UTC−03:00) Buenos Aires" })).toBeTruthy();
  });

  test("in Spanish", () => {
    const texts = textsFor("es").schedule;
    render(
      <ScheduleView workStartTime="09:00" options={OPTIONS} selected="UTC" texts={texts} save={save} />,
    );
    expect(screen.getByRole("heading", { name: texts.title })).toBeTruthy();
    expect(screen.getByRole("button", { name: texts.save })).toBeTruthy();
  });
});
