import type { Texts } from "@/lib/i18n/texts";
import type { ScheduleState } from "./schedule-actions";
import { ScheduleForm } from "./schedule-form";
import { SettingsSection } from "./settings-section";

/**
 * When Inboxa runs on its own: the user's work start time and time zone.
 * The action comes in props so it can be tested.
 */
export function ScheduleView({
  workStartTime,
  options,
  selected,
  texts,
  save,
}: {
  workStartTime: string;
  /** Built on the server (zoneChoice): labels with offsets, the stored zone matched. */
  options: { value: string; label: string }[];
  selected: string;
  texts: Texts["schedule"];
  save: (previous: ScheduleState, form: FormData) => Promise<ScheduleState>;
}) {
  return (
    <SettingsSection id="schedule" title={texts.title} description={texts.help}>
      <ScheduleForm
          action={save}
          workStartTime={workStartTime}
          options={options}
          selected={selected}
          texts={{
            workStartTime: texts.workStartTime,
            timeZone: texts.timeZone,
            save: texts.save,
            saving: texts.saving,
            saved: texts.saved,
            browserZone: texts.browserZone,
            useBrowserZone: texts.useBrowserZone,
          }}
        />
    </SettingsSection>
  );
}
