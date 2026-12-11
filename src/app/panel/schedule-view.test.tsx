import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { textsFor } from "@/lib/i18n/texts";
import { ScheduleView } from "./schedule-view";

const ZONES = ["America/Argentina/Buenos_Aires", "Europe/Madrid", "UTC"];
const save = vi.fn();

describe("ScheduleView", () => {
  test("shows the current time and selected zone", () => {
    const texts = textsFor("en").schedule;
    render(
      <ScheduleView
        workStartTime="08:15"
        timeZone="Europe/Madrid"
        zones={ZONES}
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

  test("keeps a stored zone that is not in the list selectable", () => {
    const texts = textsFor("en").schedule;
    render(
      <ScheduleView workStartTime="09:00" timeZone="Etc/GMT+3" zones={ZONES} texts={texts} save={save} />,
    );
    expect((screen.getByLabelText(texts.timeZone) as HTMLSelectElement).value).toBe("Etc/GMT+3");
  });

  test("in Spanish", () => {
    const texts = textsFor("es").schedule;
    render(
      <ScheduleView workStartTime="09:00" timeZone="UTC" zones={ZONES} texts={texts} save={save} />,
    );
    expect(screen.getByRole("heading", { name: texts.title })).toBeTruthy();
    expect(screen.getByRole("button", { name: texts.save })).toBeTruthy();
  });
});
