import type { Texts } from "@/lib/i18n/texts";
import type { FolderSetting } from "@/lib/processing/store";
import type { FolderFormState } from "./folder-actions";
import { FoldersForm } from "./folders-form";
import { SettingsSection } from "./settings-section";

/** Settings → Folders. The action comes in props so it can be tested. */
export function FoldersView({
  settings,
  texts,
  save,
}: {
  settings: FolderSetting[];
  texts: Pick<Texts, "folderSettings" | "folders">;
  save: (previous: FolderFormState, form: FormData) => Promise<FolderFormState>;
}) {
  const t = texts.folderSettings;
  return (
    <SettingsSection id="folders" title={t.title} description={t.description}>
      <FoldersForm
        action={save}
        settings={settings}
        names={texts.folders}
        texts={{
          use: t.use,
          keepInInbox: t.keepInInbox,
          keepInInboxHint: t.keepInInboxHint,
          offNote: t.offNote,
          save: t.save,
          saving: t.saving,
          saved: t.saved,
        }}
      />
    </SettingsSection>
  );
}
