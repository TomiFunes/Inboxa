"use server";

import { refresh } from "next/cache";
import { verifySession } from "@/lib/auth/session";
import { getLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { PrismaSenderStore } from "@/lib/senders/prisma-store";
import { normalizeEmail } from "@/lib/senders/rule";

export type AddSenderState =
  | { status: "inicial" }
  | { status: "ok" }
  | { status: "error"; message: string };

/**
 * Agrega una dirección a los remitentes personales del usuario de la SESIÓN
 * (nunca de un id que venga del formulario). Repetida no es un error.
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
  if (result === "tope") return { status: "error", message: texts.limit };
  refresh();
  return { status: "ok" };
}

/** Quita una dirección; el almacén solo borra si es del usuario de la sesión. */
export async function removeSender(id: string): Promise<void> {
  const { user } = await verifySession();
  // Una Server Action se puede llamar a mano con cualquier valor: un objeto
  // llegaría a Prisma como filtro (por ejemplo, { not: "" } borraría todas).
  if (typeof id !== "string" || id === "") return;
  await new PrismaSenderStore().remove(user.id, id);
  refresh();
}
