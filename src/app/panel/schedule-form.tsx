"use client";

import {
  useActionState,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { matchZone, type ZoneOption as FullZoneOption } from "@/lib/schedule/zones";
import type { ScheduleState } from "./schedule-actions";

/** The form only needs the value and its label, not the offset. */
type ZoneOption = Pick<FullZoneOption, "value" | "label">;

function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// The browser's zone never changes while the page is open: nothing to subscribe to.
const subscribe = () => () => {};

/** Work start time and time zone. It receives only its texts. */
export function ScheduleForm({
  action,
  workStartTime,
  options,
  selected,
  texts,
  detectZone = browserZone,
}: {
  action: (previous: ScheduleState, form: FormData) => Promise<ScheduleState>;
  workStartTime: string;
  options: ZoneOption[];
  selected: string;
  texts: {
    workStartTime: string;
    timeZone: string;
    save: string;
    saving: string;
    saved: string;
    browserZone: string;
    useBrowserZone: string;
  };
  /** Only for tests: the browser's zone. */
  detectZone?: () => string;
}) {
  const [state, save, saving] = useActionState<ScheduleState, FormData>(action, {
    status: "idle",
  });
  const [zone, setZone] = useState(selected);
  // After an action finishes, React resets the form (form.reset()). A controlled
  // <select> has no default option to go back to, so the browser would show
  // another zone while `zone` still holds the saved one, and the next Save would
  // send what is shown. The reset runs after React writes the DOM and before
  // layout effects: putting `zone` back here wins, before anything is painted.
  const zoneSelect = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    if (zoneSelect.current) zoneSelect.current.value = zone;
  }, [state, zone]);
  // On the server (and while hydrating) the visitor's zone is unknown: null, so
  // the server HTML and the browser's first render match. Then it is read.
  const detected = useSyncExternalStore(subscribe, detectZone, () => null);
  const suggestion = useMemo(() => {
    const value = detected ? matchZone(detected, options) : null;
    return options.find((o) => o.value === value);
  }, [detected, options]);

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
        <Select
          ref={zoneSelect}
          name="timeZone"
          value={zone}
          onChange={(event) => setZone(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </label>
      {suggestion && suggestion.value !== zone && (
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
          <span>
            {texts.browserZone}{" "}
            <strong className="font-medium text-foreground">{suggestion.label}</strong>
          </span>
          {/* It only selects it: saving is still the user's click. */}
          <Button variant="link" size="sm" onClick={() => setZone(suggestion.value)}>
            {texts.useBrowserZone}
          </Button>
        </p>
      )}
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
