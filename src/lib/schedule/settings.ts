import { z } from "zod";
import { isValidTimeZone, parseWorkStartTime } from "./clock";

const timeSchema = z.string().refine((value) => parseWorkStartTime(value) !== null);
const zoneSchema = z.string().refine(isValidTimeZone);

/**
 * Reads the schedule form. A form can be posted by hand with anything in it,
 * so the zone is checked against what Intl accepts, not only against the list.
 */
export function parseScheduleSettings(
  form: FormData,
): { workStartTime: string; timeZone: string } | { error: "time" | "zone" } {
  const time = timeSchema.safeParse(form.get("workStartTime"));
  if (!time.success) return { error: "time" };
  const zone = zoneSchema.safeParse(form.get("timeZone"));
  if (!zone.success) return { error: "zone" };
  return { workStartTime: time.data, timeZone: zone.data };
}
