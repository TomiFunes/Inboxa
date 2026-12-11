import { describe, expect, test } from "vitest";
import { parseScheduleSettings } from "./settings";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseScheduleSettings", () => {
  test("accepts a valid time and zone", () => {
    expect(parseScheduleSettings(form({ workStartTime: "09:30", timeZone: "Europe/Madrid" }))).toEqual({
      workStartTime: "09:30",
      timeZone: "Europe/Madrid",
    });
  });

  test("rejects an impossible time", () => {
    expect(parseScheduleSettings(form({ workStartTime: "25:00", timeZone: "Europe/Madrid" }))).toEqual({
      error: "time",
    });
  });

  test("rejects an unknown time zone without saving", () => {
    expect(parseScheduleSettings(form({ workStartTime: "09:00", timeZone: "Mars/Base" }))).toEqual({
      error: "zone",
    });
  });

  test("missing fields give the matching error", () => {
    expect(parseScheduleSettings(form({ timeZone: "Europe/Madrid" }))).toEqual({ error: "time" });
    expect(parseScheduleSettings(form({ workStartTime: "09:00" }))).toEqual({ error: "zone" });
  });
});
