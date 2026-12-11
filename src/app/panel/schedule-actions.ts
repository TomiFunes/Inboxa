"use server";

import { refresh } from "next/cache";
import { verifySession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { getLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { parseScheduleSettings } from "@/lib/schedule/settings";

export type ScheduleState =
  | { status: "idle" }
  | { status: "ok" }
  | { status: "error"; message: string };

/** Saves the work start time and time zone of the SESSION user (never an id from the form). */
export async function saveSchedule(
  _previous: ScheduleState,
  form: FormData,
): Promise<ScheduleState> {
  const { user } = await verifySession();
  const texts = textsFor(await getLanguage()).schedule;

  const settings = parseScheduleSettings(form);
  if ("error" in settings) {
    return {
      status: "error",
      message: settings.error === "time" ? texts.invalidTime : texts.invalidZone,
    };
  }
  await getDb().user.update({ where: { id: user.id }, data: settings });
  refresh();
  return { status: "ok" };
}
