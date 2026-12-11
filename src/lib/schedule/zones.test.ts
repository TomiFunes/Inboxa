import { describe, expect, test } from "vitest";
import { matchZone, zoneChoice, zoneOptions } from "./zones";

// December: Madrid is UTC+1, Buenos Aires UTC−3, Kolkata UTC+5:30, St. John's UTC−3:30.
const NOW = new Date("2026-12-11T12:00:00Z");

describe("zoneOptions", () => {
  test("adds UTC, sorts by offset and uses modern city names", () => {
    const options = zoneOptions(["Asia/Calcutta", "Europe/Madrid", "America/Buenos_Aires"], NOW);
    expect(options.map((o) => [o.value, o.label])).toEqual([
      ["America/Buenos_Aires", "(UTC−03:00) Buenos Aires"],
      ["UTC", "(UTC+00:00) UTC"],
      ["Europe/Madrid", "(UTC+01:00) Madrid"],
      ["Asia/Calcutta", "(UTC+05:30) Kolkata"],
    ]);
  });

  test("drops invalid ids and keeps a single UTC", () => {
    expect(zoneOptions(["Mars/Olympus", "UTC"], NOW).map((o) => o.value)).toEqual(["UTC"]);
  });

  test("half-hour offsets and underscores", () => {
    expect(zoneOptions(["America/St_Johns"], NOW)[0]).toMatchObject({
      value: "America/St_Johns",
      label: "(UTC−03:30) St Johns",
      offsetMinutes: -210,
    });
  });

  test("a repeated label gets the full id", () => {
    const labels = zoneOptions(["America/Cordoba", "America/Argentina/Cordoba"], NOW).map(
      (o) => o.label,
    );
    expect(labels).toContain("(UTC−03:00) Cordoba (America/Argentina/Cordoba)");
    expect(labels).toContain("(UTC−03:00) Cordoba (America/Cordoba)");
  });
});

describe("matchZone", () => {
  const options = zoneOptions(["America/Buenos_Aires", "Europe/Madrid"], NOW);
  // What an engine that canonicalizes to the old ICU ids would answer.
  const oldIcu = (zone: string) =>
    zone === "America/Argentina/Buenos_Aires" ? "America/Buenos_Aires" : zone;

  test("an exact id matches itself", () => {
    expect(matchZone("Europe/Madrid", options)).toBe("Europe/Madrid");
  });

  test("an alias matches its listed equivalent", () => {
    expect(matchZone("America/Argentina/Buenos_Aires", options, oldIcu)).toBe(
      "America/Buenos_Aires",
    );
  });

  test("also when the list has the long id and the value is the old one", () => {
    const longList = [{ value: "America/Argentina/Buenos_Aires" }];
    expect(matchZone("America/Buenos_Aires", longList, oldIcu)).toBe(
      "America/Argentina/Buenos_Aires",
    );
  });

  test("an unknown or invalid zone is null and never throws", () => {
    expect(matchZone("Asia/Tokyo", options)).toBeNull();
    expect(matchZone("Nope/Zone", options)).toBeNull();
  });
});

describe("zoneChoice", () => {
  const options = zoneOptions(["America/Buenos_Aires", "Europe/Madrid"], NOW);
  const oldIcu = (zone: string) =>
    zone === "America/Argentina/Buenos_Aires" ? "America/Buenos_Aires" : zone;

  test("selects the equivalent entry instead of adding a duplicate", () => {
    const choice = zoneChoice("America/Argentina/Buenos_Aires", options, NOW, oldIcu);
    expect(choice.selected).toBe("America/Buenos_Aires");
    expect(choice.options).toBe(options);
  });

  test("keeps a valid zone that is not in the list, labeled, at the top", () => {
    const choice = zoneChoice("Asia/Tokyo", options, NOW);
    expect(choice.selected).toBe("Asia/Tokyo");
    expect(choice.options[0]).toMatchObject({ value: "Asia/Tokyo", label: "(UTC+09:00) Tokyo" });
    expect(choice.options).toHaveLength(options.length + 1);
  });

  test("keeps a zone Intl rejects (stored before validation) as its raw id", () => {
    const choice = zoneChoice("Mars/Base", options, NOW);
    expect(choice.selected).toBe("Mars/Base");
    expect(choice.options[0]).toMatchObject({ value: "Mars/Base", label: "Mars/Base" });
  });
});
