/**
 * The time-zone list of the Settings page. Pure functions over `Intl`, safe in
 * the browser too (no server imports). The values stay the ids `Intl` returns;
 * only the labels are made readable.
 */

export type ZoneOption = { value: string; label: string; offsetMinutes: number };

/** ICU still lists some cities by their old names: the label uses today's. */
const RENAMED: Record<string, string> = {
  Calcutta: "Kolkata",
  Saigon: "Ho Chi Minh",
  Katmandu: "Kathmandu",
  Kiev: "Kyiv",
  Rangoon: "Yangon",
  Godthab: "Nuuk",
  Faeroe: "Faroe",
  Asmera: "Asmara",
  Truk: "Chuuk",
  Ponape: "Pohnpei",
  Enderbury: "Kanton",
};

/** Offset from UTC at that instant, in minutes (−180 for UTC−03:00). Throws on an invalid zone. */
function offsetMinutes(zone: string, now: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? "");
  if (!match) return 0; // "GMT": UTC itself
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

function offsetText(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const abs = Math.abs(minutes);
  // A real minus sign (U+2212), not a hyphen.
  return `UTC${minutes < 0 ? "−" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function city(zone: string): string {
  const last = zone.split("/").at(-1) ?? zone;
  return (RENAMED[last] ?? last).replaceAll("_", " ");
}

/** One option per valid id, plus UTC; sorted by offset (at `now`), then by label. */
export function zoneOptions(zones: readonly string[], now: Date): ZoneOption[] {
  const ids = zones.includes("UTC") ? zones : [...zones, "UTC"];
  const options: ZoneOption[] = [];
  for (const value of ids) {
    try {
      const offset = offsetMinutes(value, now);
      options.push({ value, label: `(${offsetText(offset)}) ${city(value)}`, offsetMinutes: offset });
    } catch {
      // An id this engine does not know: left out.
    }
  }
  const counts = new Map<string, number>();
  for (const { label } of options) counts.set(label, (counts.get(label) ?? 0) + 1);
  for (const option of options) {
    if ((counts.get(option.label) ?? 0) > 1) option.label = `${option.label} (${option.value})`;
  }
  return options.sort(
    (a, b) => a.offsetMinutes - b.offsetMinutes || a.label.localeCompare(b.label, "en"),
  );
}

/** The id an engine uses for a zone: old engines turn aliases into ICU's ids. Throws on an invalid zone. */
export function canonicalZone(zone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions().timeZone;
}

/**
 * The option that IS this zone: the same id, or the same zone under another
 * name ("America/Argentina/Buenos_Aires" and the old "America/Buenos_Aires").
 * Null when there is none or the zone is invalid; it never throws.
 */
export function matchZone(
  value: string,
  options: readonly { value: string }[],
  canonical: (zone: string) => string = canonicalZone,
): string | null {
  if (options.some((o) => o.value === value)) return value;
  let target: string;
  try {
    target = canonical(value);
  } catch {
    return null;
  }
  if (options.some((o) => o.value === target)) return target;
  for (const option of options) {
    try {
      if (canonical(option.value) === target) return option.value;
    } catch {
      // An option this engine does not know cannot be the match.
    }
  }
  return null;
}

/**
 * The options to show and the one to select for the stored zone. A stored
 * zone with no equivalent in the list stays selectable, at the top: labeled
 * like the others when valid, as its raw id when Intl rejects it.
 */
export function zoneChoice(
  current: string,
  options: ZoneOption[],
  now: Date,
  canonical: (zone: string) => string = canonicalZone,
): { options: ZoneOption[]; selected: string } {
  const matched = matchZone(current, options, canonical);
  if (matched) return { options, selected: matched };
  let own: ZoneOption = { value: current, label: current, offsetMinutes: 0 };
  try {
    const offset = offsetMinutes(current, now);
    own = { value: current, label: `(${offsetText(offset)}) ${city(current)}`, offsetMinutes: offset };
  } catch {
    // Invalid: keep the raw id, so the user sees what is stored and can change it.
  }
  return { options: [own, ...options], selected: current };
}
