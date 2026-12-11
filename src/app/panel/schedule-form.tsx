"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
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
    <form action={save} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">{texts.workStartTime}</span>
        <Input
          type="time"
          name="workStartTime"
          required
          defaultValue={workStartTime}
          className="w-36 tabular-nums"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">{texts.timeZone}</span>
        <Select name="timeZone" defaultValue={timeZone}>
            {options.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
          ))}
        </Select>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? texts.saving : texts.save}
        </Button>
        {state.status === "ok" && <Notice tone="success">{texts.saved}</Notice>}
      </div>
      {state.status === "error" && <Notice tone="error">{state.message}</Notice>}
    </form>
  );
}
