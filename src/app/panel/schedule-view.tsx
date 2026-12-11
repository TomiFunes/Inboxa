import type { Texts } from "@/lib/i18n/texts";
import type { ScheduleState } from "./schedule-actions";
import { ScheduleForm } from "./schedule-form";

/**
 * When Inboxa runs on its own: the user's work start time and time zone.
 * The action comes in props so it can be tested.
 */
export function ScheduleView({
  workStartTime,
  timeZone,
  zones,
  texts,
  save,
}: {
  workStartTime: string;
  timeZone: string;
  zones: string[];
  texts: Texts["schedule"];
  save: (previous: ScheduleState, form: FormData) => Promise<ScheduleState>;
}) {
  return (
    <section aria-labelledby="schedule-title" className="w-full max-w-xl">
      <h2
        id="schedule-title"
        className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
      >
        {texts.title}
      </h2>
      <div className="flex flex-col gap-3 rounded-xl bg-white px-4 py-3 dark:bg-zinc-900">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{texts.help}</p>
        <ScheduleForm
          action={save}
          workStartTime={workStartTime}
          timeZone={timeZone}
          zones={zones}
          texts={{
            workStartTime: texts.workStartTime,
            timeZone: texts.timeZone,
            save: texts.save,
            saving: texts.saving,
            saved: texts.saved,
          }}
        />
      </div>
    </section>
  );
}
