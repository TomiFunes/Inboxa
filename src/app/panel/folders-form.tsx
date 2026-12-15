"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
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

/**
 * One row per folder with its two boxes. It receives the folder names already
 * translated. Both boxes are controlled, and the form is submitted by hand:
 * React 19 resets a form after its `action` finishes, which would make the
 * boxes show values the user did not save.
 */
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
  const [values, setValues] = useState(settings);
  const update = (key: FolderSetting["key"], change: Partial<FolderSetting>) =>
    setValues(values.map((v) => (v.key === key ? { ...v, ...change } : v)));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => formAction(form));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <ul className="divide-y divide-border border-y border-border">
        {values.map((s) => {
          const hintId = `${s.key}-inbox-hint`;
          const offId = `${s.key}-off-note`;
          return (
            <li key={s.key}>
              <fieldset className="flex flex-col gap-2 py-3">
                <legend className="font-medium">{names[s.key]}</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name={`active:${s.key}`}
                      checked={s.active}
                      onChange={(e) => update(s.key, { active: e.target.checked })}
                      className="size-4 accent-primary"
                    />
                    {texts.use}
                  </label>
                  <span className="flex items-center gap-2 has-disabled:opacity-60">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name={`inbox:${s.key}`}
                        checked={s.staysInInbox}
                        onChange={(e) => update(s.key, { staysInInbox: e.target.checked })}
                        disabled={!s.active}
                        aria-describedby={s.active ? hintId : `${hintId} ${offId}`}
                        className="size-4 accent-primary"
                      />
                      {texts.keepInInbox}
                    </label>
                    <span id={hintId} className="text-muted-foreground">
                      {texts.keepInInboxHint}
                    </span>
                  </span>
                  {/* A disabled box is not posted: this carries what the user picked. */}
                  {!s.active && s.staysInInbox && (
                    <input type="hidden" name={`inbox:${s.key}`} value="on" />
                  )}
                </div>
                {!s.active && (
                  <p id={offId} className="text-sm text-muted-foreground">
                    {texts.offNote}
                  </p>
                )}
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
