"use server";

import { refresh } from "next/cache";
import { verifySession } from "@/lib/auth/session";
import { getLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { FOLDER_KEYS } from "@/lib/processing/folders";
import { PrismaProcessingStore } from "@/lib/processing/prisma-store";

export type FolderFormState =
  | { status: "idle" }
  | { status: "ok" }
  | { status: "error"; message: string };

/**
 * Saves the folder settings of the SESSION user. The form posts `active:<key>`
 * and `inbox:<key>` checkboxes; an unchecked box is simply absent.
 */
export async function saveFolders(
  _previous: FolderFormState,
  form: FormData,
): Promise<FolderFormState> {
  const { user } = await verifySession();
  const settings = FOLDER_KEYS.map((key) => ({
    key,
    active: form.get(`active:${key}`) === "on",
    staysInInbox: form.get(`inbox:${key}`) === "on",
  }));
  try {
    await new PrismaProcessingStore().saveFolderSettings(user.id, settings);
  } catch (error) {
    console.error("[folders] could not save the settings", error);
    return { status: "error", message: textsFor(await getLanguage()).folderSettings.error };
  }
  refresh();
  return { status: "ok" };
}
