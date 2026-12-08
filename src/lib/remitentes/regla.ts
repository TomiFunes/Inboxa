import { z } from "zod";
import type { Clasificacion } from "@/lib/ia/clasificador";

const esEmail = z.email();

/** La forma en que se guarda y se compara una dirección: minúsculas, sin espacios. null si no es un email. */
export function normalizarEmail(texto: string): string | null {
  const limpio = texto.trim().toLowerCase();
  return esEmail.safeParse(limpio).success ? limpio : null;
}

/** La dirección del remitente de un mail ("Nombre <a@b.com>", `"A, B" <a@b.com>` o "a@b.com"), normalizada. */
export function direccionDe(de: string): string | null {
  const entreAngulos = /<([^>]*)>\s*$/.exec(de);
  return normalizarEmail(entreAngulos ? entreAngulos[1] : de);
}

/**
 * Lo que eligió el usuario manda sobre la IA: un remitente de su lista va a
 * `personal` con confianza alta. La excepción es `requiere_accion`, que gana
 * porque además aparece primero en el resumen. Se conservan quePide y plazo.
 */
export function aplicarRemitentesPersonales(
  clasificacion: Clasificacion,
  de: string,
  personales: ReadonlySet<string>,
): Clasificacion {
  if (clasificacion.carpeta === "requiere_accion") return clasificacion;
  const direccion = direccionDe(de);
  if (direccion === null || !personales.has(direccion)) return clasificacion;
  return { ...clasificacion, carpeta: "personal", confianza: "alta" };
}
