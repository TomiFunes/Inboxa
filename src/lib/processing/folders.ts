import type { Language } from "@/lib/i18n/languages";
import { textsFor } from "@/lib/i18n/texts";

/** Stable identifier of each folder: the AI and the database use this, never the name. */
export const FOLDER_KEYS = [
  "action_required",
  "to_reply",
  "fyi",
  "admin",
  "notifications",
  "newsletters",
  "personal",
] as const;
export type FolderKey = (typeof FOLDER_KEYS)[number];

/**
 * Checks a key read from the database. An old (Spanish) key means the data
 * migration was not applied, or an older Inboxa wrote it after the migration:
 * stop before creating duplicate folders.
 */
export function parseFolderKey(value: string): FolderKey {
  if ((FOLDER_KEYS as readonly string[]).includes(value)) return value as FolderKey;
  throw new Error(
    `Unknown folder key "${value}": apply the pending migrations with npx prisma migrate deploy; ` +
      "if nothing is pending, an older version of Inboxa wrote it after the migration " +
      "and that row has to be fixed by hand.",
  );
}

/**
 * A default folder. It has no name: the visible name depends on the
 * profile language and comes from the dictionaries (`folderName`).
 */
export type FolderDefinition = {
  key: FolderKey;
  /** The criterion the AI reads to decide whether an email goes here. */
  description: string;
  /** If true, the thread is labeled but does not leave the inbox. */
  staysInInbox: boolean;
  position: number;
};

/**
 * The folders every user starts with (table in the Phase 3 spec,
 * plus "personal"). A new folder goes at the end: `ensureFolders` does not change
 * the order of the ones already in the database.
 */
export const DEFAULT_FOLDERS: readonly FolderDefinition[] = [
  {
    key: "action_required",
    description:
      "asks to do something today or has a close deadline: approve, pay, sign, confirm, deliver, attend",
    staysInInbox: true,
    position: 1,
  },
  {
    key: "to_reply",
    description:
      "a person is waiting for an answer, but with no urgency or close deadline",
    staysInInbox: false,
    position: 2,
  },
  {
    key: "fyi",
    description:
      "messages from people or the team worth reading that ask for nothing: news, minutes, internal notices",
    staysInInbox: false,
    position: 3,
  },
  {
    key: "admin",
    description: "invoices, payments, receipts, contracts, taxes and HR",
    staysInInbox: false,
    position: 4,
  },
  {
    key: "notifications",
    description:
      "automatic notices and alerts from systems: tools, services, security, shipments, calendar, appointments",
    staysInInbox: false,
    position: 5,
  },
  {
    key: "newsletters",
    description: "bulletins, advertising, promotions and marketing",
    staysInInbox: false,
    position: 6,
  },
  {
    key: "personal",
    description:
      "written by a person, not by a system, about the personal life of whoever receives it and not about their work: partner, family, friends; also replies to their job applications",
    staysInInbox: true,
    position: 7,
  },
];

/** Visible name of the folder in the requested language. */
export function folderName(key: FolderKey, language: Language): string {
  return textsFor(language).folders[key];
}

/** Label name at the provider: all under "Inboxa/" so it does not clash with the user's own. */
export function labelName(key: FolderKey, language: Language): string {
  return `Inboxa/${folderName(key, language)}`;
}
