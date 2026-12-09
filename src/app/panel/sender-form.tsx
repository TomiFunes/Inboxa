"use client";

import { useActionState } from "react";
import type { AddSenderState } from "./sender-actions";

/** Agregar una dirección personal. Recibe solo sus textos. */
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
    status: "inicial",
  });

  return (
    <form action={add} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="email"
          name="email"
          required
          aria-label={placeholder}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-full border border-black/10 bg-white px-4 py-2 text-sm dark:border-white/15 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={adding}
          className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
        >
          {adding ? addingText : text}
        </button>
      </div>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      )}
    </form>
  );
}
