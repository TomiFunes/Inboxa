"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { FolderSetting } from "@/lib/processing/store";
import type { FolderFormState } from "./folder-actions";

type FormTexts = {
  use: string;
  keepInInbox: string;
  keepInInboxHint: string;
  offNote: string;
  save: string;
  saving: string;
  saved: string;
};

/** One row per folder with its two boxes. It receives the folder names already translated. */
export function FoldersForm({
  action,
  settings,
  names,
  texts,
}: {
  action: (previous: FolderFormState, form: FormData) => Promise<FolderFormState>;
  settings: FolderSetting[];
  names: Record<FolderSetting["key"], string>;
  texts: FormTexts;
}) {
  const [state, formAction, saving] = useActionState(action, { status: "idle" });
  const [active, setActive] = useState(
    () => new Map(settings.map((s) => [s.key, s.active])),
  );
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <ul className="divide-y divide-border border-y border-border">
        {settings.map((s) => {
          const on = active.get(s.key) ?? true;
          return (
            <li key={s.key}>
              <fieldset className="flex flex-col gap-2 py-3">
                <legend className="font-medium">{names[s.key]}</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name={`active:${s.key}`}
                      checked={on}
                      onChange={(e) => setActive(new Map(active).set(s.key, e.target.checked))}
                      className="size-4 accent-primary"
                    />
                    {texts.use}
                  </label>
                  <span className="flex items-center gap-2 has-disabled:opacity-60">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name={`inbox:${s.key}`}
                        defaultChecked={s.staysInInbox}
                        disabled={!on}
                        aria-describedby={`${s.key}-inbox-hint`}
                        className="size-4 accent-primary"
                      />
                      {texts.keepInInbox}
                    </label>
                    <span id={`${s.key}-inbox-hint`} className="text-muted-foreground">
                      {texts.keepInInboxHint}
                    </span>
                  </span>
                  {/* A disabled box is not posted: this keeps its saved value. */}
                  {!on && s.staysInInbox && <input type="hidden" name={`inbox:${s.key}`} value="on" />}
                </div>
                {!on && <p className="text-sm text-muted-foreground">{texts.offNote}</p>}
              </fieldset>
            </li>
          );
        })}
      </ul>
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
