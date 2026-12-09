import type { Language } from "../languages";
import { en, type Texts } from "./en";
import { es } from "./es";

export type { Texts };

const DICTIONARIES: Record<Language, Texts> = { en, es };

/** Todos los textos visibles en el idioma pedido. */
export function textsFor(language: Language): Texts {
  return DICTIONARIES[language];
}
