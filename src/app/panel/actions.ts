"use server";

import { refresh } from "next/cache";
import { verifySession } from "@/lib/auth/session";
import { MailConnectionError } from "@/lib/mail/types";
import { AiConfigurationError } from "@/lib/ai/classifier";
import { DEFAULT_LANGUAGE, parseLanguage } from "@/lib/i18n/languages";
import { getLanguage } from "@/lib/i18n/server";
import { textsFor } from "@/lib/i18n/texts";
import { processUserInbox } from "@/lib/processing/create";
import { resultMessage } from "@/lib/processing/result-message";

export type ProcessingState =
  | { status: "ok"; message: string }
  | { status: "reconectar" }
  | { status: "error"; message: string };

/** Botón "Procesar ahora": clasifica y ordena la bandeja del usuario. */
export async function processNow(): Promise<ProcessingState> {
  const { user } = await verifySession();
  // Dos idiomas distintos, a propósito: las etiquetas de Gmail siguen al
  // PERFIL (las ve también cuando Inboxa corre sin él), y el mensaje de
  // respuesta sigue a la INTERFAZ que está mirando ahora.
  const profileLanguage = parseLanguage(user.language) ?? DEFAULT_LANGUAGE;
  const uiLanguage = await getLanguage();
  const texts = textsFor(uiLanguage).processNow;

  try {
    const run = await processUserInbox(
      { id: user.id, timeZone: user.timeZone },
      profileLanguage,
    );
    if (!run) return { status: "reconectar" };
    // Vuelve a renderizar el panel: la lista no debe mostrar lo que se movió,
    // y el resumen nuevo tiene que aparecer.
    refresh();
    const message = resultMessage(run.processing, uiLanguage);
    // Si solo falló el resumen, la bandeja quedó ordenada: es un aviso, no un error.
    return {
      status: "ok",
      message:
        run.summary === "fallo"
          ? `${message}. ${textsFor(uiLanguage).summary.couldNotDeliver}`
          : message,
    };
  } catch (error) {
    if (error instanceof MailConnectionError) return { status: "reconectar" };
    // El detalle (qué variable falta, qué respondió la API) va solo al log del
    // servidor: al usuario le sirve saber qué pasó, no el mensaje interno.
    console.error("[procesamiento] no se pudo procesar la bandeja", error);
    if (error instanceof AiConfigurationError) {
      return { status: "error", message: texts.configError };
    }
    return { status: "error", message: texts.genericError };
  }
}
