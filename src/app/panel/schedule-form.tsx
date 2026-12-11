"use client";

import { useActionState } from "react";
import type { ScheduleState } from "./schedule-actions";

/** Work start time and time zone. It receives only its texts. */
export function ScheduleForm({
  action,
  workStartTime,
  timeZone,
  zones,
  texts,
}: {
  action: (previous: ScheduleState, form: FormData) => Promise<ScheduleState>;
  workStartTime: string;
  timeZone: string;
  zones: string[];
  texts: {
    workStartTime: string;
    timeZone: string;
    save: string;
    saving: string;
    saved: string;
  };
}) {
  const [state, save, saving] = useActionState<ScheduleState, FormData>(action, {
    status: "idle",
  });
  // A zone saved before (or by another browser) stays selectable even if this list lacks it.
  const options = zones.includes(timeZone) ? zones : [timeZone, ...zones];

  return (
    <form action={save} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          {texts.workStartTime}
          <input
            type="time"
            name="workStartTime"
            required
            defaultValue={workStartTime}
            className="rounded-full border border-black/10 bg-white px-4 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
          />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          {texts.timeZone}
          <select
            name="timeZone"
            defaultValue={timeZone}
            className="rounded-full border border-black/10 bg-white px-4 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
          >
            {options.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          {saving ? texts.saving : texts.save}
        </button>
      </div>
      {state.status === "ok" && <p className="text-sm text-green-700">{texts.saved}</p>}
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      )}
    </form>
  );
}
