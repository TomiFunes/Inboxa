"use server";

import { getCookieLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import type { ProcessingState } from "../panel/actions";
import type { FolderFormState } from "../panel/folder-actions";
import type { ScheduleState } from "../panel/schedule-actions";
import type { AddSenderState } from "../panel/sender-actions";

/*
 * The demo's Server Actions: the second documented exception to
 * "verifySession() first". They read and write nobody's data, they only answer
 * that nothing is saved. They take no arguments, so whatever a form sends is
 * ignored (a function with fewer parameters still fits the views' action props).
 * ESLint keeps auth, the database and the mail connector out of this folder.
 */

async function notSaved(): Promise<string> {
  return textsFor(await getCookieLanguage()).demo.notSaved;
}

export async function processDemo(): Promise<ProcessingState> {
  return { status: "ok", message: await notSaved() };
}

export async function saveDemoSchedule(): Promise<ScheduleState> {
  return { status: "error", message: await notSaved() };
}

export async function saveDemoFolders(): Promise<FolderFormState> {
  return { status: "error", message: await notSaved() };
}

export async function addDemoSender(): Promise<AddSenderState> {
  return { status: "error", message: await notSaved() };
}

/** Nothing to remove: the list is sample data. */
export async function removeDemoSender(): Promise<void> {}
