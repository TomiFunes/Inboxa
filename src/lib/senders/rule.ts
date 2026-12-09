import { z } from "zod";
import type { Classification } from "@/lib/ai/classifier";

const isEmail = z.email();

/** La forma en que se guarda y se compara una dirección: minúsculas, sin espacios. null si no es un email. */
export function normalizeEmail(text: string): string | null {
  const clean = text.trim().toLowerCase();
  return isEmail.safeParse(clean).success ? clean : null;
}

/** La dirección del remitente de un mail ("Nombre <a@b.com>", `"A, B" <a@b.com>` o "a@b.com"), normalizada. */
export function addressOf(from: string): string | null {
  const angleBracketMatch = /<([^>]*)>\s*$/.exec(from);
  return normalizeEmail(angleBracketMatch ? angleBracketMatch[1] : from);
}

/**
 * Lo que eligió el usuario manda sobre la IA: un remitente de su lista va a
 * `personal` con confianza alta. La excepción es `requiere_accion`, que gana
 * porque además aparece primero en el resumen. Se conservan quePide y plazo.
 */
export function applyPersonalSenders(
  classification: Classification,
  from: string,
  personalSenders: ReadonlySet<string>,
): Classification {
  if (classification.folder === "requiere_accion") return classification;
  const address = addressOf(from);
  if (address === null || !personalSenders.has(address)) return classification;
  return { ...classification, folder: "personal", confidence: "alta" };
}
