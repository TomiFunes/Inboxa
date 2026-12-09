import type { Texts } from "@/lib/i18n/texts";
import type { PersonalSender } from "@/lib/senders/store";
import type { AddSenderState } from "./sender-actions";
import { AddSenderForm } from "./sender-form";

/**
 * Las direcciones personales del usuario: lista con "quitar" por fila y el
 * formulario para agregar. Las acciones llegan por props para poder testearla.
 */
export function SendersView({
  senders,
  texts,
  add,
  remove,
}: {
  senders: PersonalSender[];
  texts: Texts["senders"];
  add: (previous: AddSenderState, form: FormData) => Promise<AddSenderState>;
  remove: (id: string) => Promise<void>;
}) {
  return (
    <section aria-labelledby="senders-title" className="w-full max-w-xl">
      <h2
        id="senders-title"
        className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500"
      >
        {texts.title}
      </h2>
      <div className="flex flex-col gap-3 rounded-xl bg-white px-4 py-3 dark:bg-zinc-900">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{texts.explanation}</p>
        {senders.length === 0 ? (
          <p className="text-sm text-zinc-500">{texts.empty}</p>
        ) : (
          <ul className="divide-y divide-black/5 dark:divide-white/10">
            {senders.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate text-sm">{r.email}</span>
                {/* Un formulario por fila: funciona aunque el JavaScript no haya cargado. */}
                <form action={remove.bind(null, r.id)}>
                  <button
                    type="submit"
                    className="text-sm text-zinc-500 underline-offset-2 hover:text-red-600 hover:underline"
                  >
                    {texts.remove}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AddSenderForm
          action={add}
          placeholder={texts.placeholder}
          text={texts.add}
          addingText={texts.adding}
        />
      </div>
    </section>
  );
}
