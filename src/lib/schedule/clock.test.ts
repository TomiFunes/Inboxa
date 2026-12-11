import { describe, expect, test } from "vitest";
import {
  formatMinutes,
  dueAt,
  isDue,
  isValidTimeZone,
  localClock,
  parseWorkStartTime,
} from "./clock";

const BUENOS_AIRES = "America/Argentina/Buenos_Aires"; // UTC-3, no DST
const nineInBuenosAires = { workStartTime: "09:00", timeZone: BUENOS_AIRES };

/** An instant given as Buenos Aires local time on 2026-12-11. */
function baTime(hhmm: string): Date {
  return new Date(`2026-12-11T${hhmm}:00-03:00`);
}

describe("localClock", () => {
  test("gives the local date and the minutes since local midnight", () => {
    expect(localClock(new Date("2026-12-11T11:30:00Z"), BUENOS_AIRES)).toEqual({
      date: "2026-12-11",
      minutes: 510,
    });
  });

  test("it can already be tomorrow in another zone", () => {
    expect(localClock(new Date("2026-12-11T11:30:00Z"), "Pacific/Auckland")).toEqual({
      date: "2026-12-12",
      minutes: 30,
    });
  });
});

describe("parseWorkStartTime", () => {
  test.each([
    ["09:00", 540],
    ["00:00", 0],
    ["23:59", 1439],
  ])("%s is %i minutes", (value, minutes) => {
    expect(parseWorkStartTime(value)).toBe(minutes);
  });

  test.each(["24:00", "9:00", "09:60", "", "ab:cd"])("rejects %j", (value) => {
    expect(parseWorkStartTime(value)).toBeNull();
  });
});

describe("isDue", () => {
  test("not before 30 minutes ahead of the start time", () => {
    expect(isDue(baTime("08:29"), nineInBuenosAires, null)).toBe(false);
  });

  test("due from 30 minutes before the start time", () => {
    expect(isDue(baTime("08:30"), nineInBuenosAires, null)).toBe(true);
  });

  test("still due later in the day: no upper cutoff", () => {
    expect(isDue(baTime("15:00"), nineInBuenosAires, null)).toBe(true);
  });

  test("not due when it already ran today", () => {
    expect(isDue(baTime("15:00"), nineInBuenosAires, "2026-12-11")).toBe(false);
  });

  test("due when the last run was yesterday", () => {
    expect(isDue(baTime("08:30"), nineInBuenosAires, "2026-12-10")).toBe(true);
  });

  test("starts at midnight for early start times", () => {
    const early = { workStartTime: "00:15", timeZone: BUENOS_AIRES };
    expect(isDue(baTime("00:00"), early, "2026-12-10")).toBe(true);
    // 23:45 of the previous local day still belongs to that day, which already ran.
    expect(isDue(new Date("2026-12-10T23:45:00-03:00"), early, "2026-12-10")).toBe(false);
  });

  test("runs once on a spring-forward day", () => {
    // New York jumps from 02:00 to 03:00 on 2027-03-14.
    const user = { workStartTime: "02:45", timeZone: "America/New_York" };
    expect(isDue(new Date("2027-03-14T06:59:00Z"), user, "2027-03-13")).toBe(false); // 01:59 EST
    expect(isDue(new Date("2027-03-14T07:30:00Z"), user, "2027-03-13")).toBe(true); // 03:30 EDT
    expect(isDue(new Date("2027-03-14T07:30:00Z"), user, "2027-03-14")).toBe(false);
  });

  test("an invalid zone or time is not due, without throwing", () => {
    const now = baTime("10:00");
    expect(isDue(now, { workStartTime: "09:00", timeZone: "Mars/Base" }, null)).toBe(false);
    expect(isDue(now, { workStartTime: "nine", timeZone: BUENOS_AIRES }, null)).toBe(false);
  });
});

describe("dueAt", () => {
  test("is the local minute the window opened", () => {
    expect(dueAt(nineInBuenosAires)).toBe(510);
    expect(dueAt({ workStartTime: "00:15", timeZone: BUENOS_AIRES })).toBe(0);
  });
});

describe("isValidTimeZone", () => {
  test("accepts an IANA zone and rejects anything else", () => {
    expect(isValidTimeZone(BUENOS_AIRES)).toBe(true);
    expect(isValidTimeZone("Mars/Base")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

describe("formatMinutes", () => {
  test.each([
    [0, "00:00"],
    [510, "08:30"],
    [1439, "23:59"],
  ])("%i minutes is %s", (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text);
  });
});
