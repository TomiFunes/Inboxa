import { z } from "zod";
import type { Classification } from "@/lib/ai/classifier";

const isEmail = z.email();

/** How an address is stored and compared: lowercase, no spaces. null if it is not an email. */
export function normalizeEmail(text: string): string | null {
  const clean = text.trim().toLowerCase();
  return isEmail.safeParse(clean).success ? clean : null;
}

/** The sender address of an email ("Name <a@b.com>", `"A, B" <a@b.com>` or "a@b.com"), normalized. */
export function addressOf(from: string): string | null {
  const angleBracketMatch = /<([^>]*)>\s*$/.exec(from);
  return normalizeEmail(angleBracketMatch ? angleBracketMatch[1] : from);
}

/**
 * What the user chose rules over the AI: a sender from their list goes to
 * `personal` with high confidence. The exception is `action_required`, which wins
 * because it also comes first in the summary. ask and deadline are kept.
 */
export function applyPersonalSenders(
  classification: Classification,
  from: string,
  personalSenders: ReadonlySet<string>,
): Classification {
  if (classification.folder === "action_required") return classification;
  const address = addressOf(from);
  if (address === null || !personalSenders.has(address)) return classification;
  return { ...classification, folder: "personal", confidence: "high" };
}
