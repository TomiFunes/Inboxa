"use server";

import { refresh } from "next/cache";
import { verificarSesion } from "@/lib/auth/sesion";
import { obtenerIdioma } from "@/lib/idioma/servidor";
import { textosDe } from "@/lib/idioma/textos";
import { AlmacenRemitentesPrisma } from "@/lib/remitentes/almacen-prisma";
import { normalizarEmail } from "@/lib/remitentes/regla";

export type EstadoRemitente =
  | { estado: "inicial" }
  | { estado: "ok" }
  | { estado: "error"; mensaje: string };

/**
 * Agrega una dirección a los remitentes personales del usuario de la SESIÓN
 * (nunca de un id que venga del formulario). Repetida no es un error.
 */
export async function agregarRemitente(
  _anterior: EstadoRemitente,
  formulario: FormData,
): Promise<EstadoRemitente> {
  const { user } = await verificarSesion();
  const textos = textosDe(await obtenerIdioma()).remitentes;

  const campo = formulario.get("email");
  const email = typeof campo === "string" ? normalizarEmail(campo) : null;
  if (email === null) return { estado: "error", mensaje: textos.emailInvalido };

  const resultado = await new AlmacenRemitentesPrisma().agregar(user.id, email);
  if (resultado === "tope") return { estado: "error", mensaje: textos.tope };
  refresh();
  return { estado: "ok" };
}

/** Quita una dirección; el almacén solo borra si es del usuario de la sesión. */
export async function quitarRemitente(id: string): Promise<void> {
  const { user } = await verificarSesion();
  // Una Server Action se puede llamar a mano con cualquier valor: un objeto
  // llegaría a Prisma como filtro (por ejemplo, { not: "" } borraría todas).
  if (typeof id !== "string" || id === "") return;
  await new AlmacenRemitentesPrisma().quitar(user.id, id);
  refresh();
}
