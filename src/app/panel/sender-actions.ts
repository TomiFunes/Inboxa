"use server";

import { refresh } from "next/cache";
import { verifySession } from "@/lib/auth/session";
import { getLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { PrismaSenderStore } from "@/lib/senders/prisma-store";
import { normalizeEmail } from "@/lib/senders/rule";

export type AddSenderState =
  | { status: "idle" }
  | { status: "ok" }
  | { status: "error"; message: string };

/**
 * Adds an address to the personal senders of the SESSION user
 * (never of an id that comes from the form). A repeated one is not an error.
 */
export async function addSender(
  _previous: AddSenderState,
  form: FormData,
): Promise<AddSenderState> {
  const { user } = await verifySession();
  const texts = textsFor(await getLanguage()).senders;

  const field = form.get("email");
  const email = typeof field === "string" ? normalizeEmail(field) : null;
  if (email === null) return { status: "error", message: texts.invalidEmail };

  const result = await new PrismaSenderStore().add(user.id, email);
  if (result === "limit") return { status: "error", message: texts.limit };
  refresh();
  return { status: "ok" };
}

/** Removes an address; the store only deletes it if it belongs to the session user. */
export async function removeSender(id: string): Promise<void> {
  const { user } = await verifySession();
  // A Server Action can be called by hand with any value: an object would
  // reach Prisma as a filter (for example, { not: "" } would delete them all).
  if (typeof id !== "string" || id === "") return;
  await new PrismaSenderStore().remove(user.id, id);
  refresh();
}
