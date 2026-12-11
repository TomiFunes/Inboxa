"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import type { AddSenderState } from "./sender-actions";

/** Add a personal address. It receives only its texts. */
export function AddSenderForm({
  action,
  placeholder,
  text,
  addingText,
}: {
  action: (previous: AddSenderState, form: FormData) => Promise<AddSenderState>;
  placeholder: string;
  text: string;
  addingText: string;
}) {
  const [state, add, adding] = useActionState<AddSenderState, FormData>(action, {
    status: "idle",
  });

  return (
    <form action={add} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          type="email"
          name="email"
          required
          aria-label={placeholder}
          placeholder={placeholder}
          className="flex-1"
        />
        <Button type="submit" variant="secondary" disabled={adding}>
          {adding ? addingText : text}
        </Button>
      </div>
      {state.status === "error" && <Notice tone="error">{state.message}</Notice>}
    </form>
  );
}
