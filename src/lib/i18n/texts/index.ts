import type { Idioma } from "../languages";
import { en, type Textos } from "./en";
import { es } from "./es";

export type { Textos };

const DICCIONARIOS: Record<Idioma, Textos> = { en, es };

/** Todos los textos visibles en el idioma pedido. */
export function textosDe(idioma: Idioma): Textos {
  return DICCIONARIOS[idioma];
}
