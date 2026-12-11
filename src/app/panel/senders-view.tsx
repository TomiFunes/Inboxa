import type { Texts } from "@/lib/i18n/texts";
import type { PersonalSender } from "@/lib/senders/store";
import type { AddSenderState } from "./sender-actions";
import { Button } from "@/components/ui/button";
import { AddSenderForm } from "./sender-form";
import { SettingsSection } from "./settings-section";

/**
 * The user's personal addresses: a list with "remove" on each row and the
 * form to add one. The actions come in props so it can be tested.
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
    <SettingsSection id="senders" title={texts.title} description={texts.explanation}>
        {senders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{texts.empty}</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {senders.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                <span className="truncate text-sm">{r.email}</span>
                {/* One form per row: it works even if the JavaScript has not loaded. */}
                <form action={remove.bind(null, r.id)}>
                  <Button
                    type="submit"
                    variant="link"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    {texts.remove}
                  </Button>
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
    </SettingsSection>
  );
}
