"use server";

import { cookies } from "next/headers";
import { obtenerSesion } from "@/lib/auth/session";
import { COOKIE_IDIOMA, idiomaValido } from "./languages";
import { guardarIdiomaDelUsuario } from "./profile";

const UN_ANIO_EN_SEGUNDOS = 60 * 60 * 24 * 365;

/**
 * Cambia el idioma: siempre en la cookie (funciona sin sesión, por ejemplo en
 * /login) y, si hay sesión, también en el perfil (para lo que se escribe en el
 * Gmail del usuario). Es una Server Action: cualquiera puede llamarla con
 * cualquier valor, por eso se valida y un valor inválido se ignora.
 */
export async function cambiarIdioma(valor: string): Promise<void> {
  const idioma = idiomaValido(valor);
  if (!idioma) return;

  (await cookies()).set(COOKIE_IDIOMA, idioma, {
    maxAge: UN_ANIO_EN_SEGUNDOS,
    sameSite: "lax",
    path: "/",
  });

  // Si falla guardar el perfil, la interfaz igual cambia (ya está en la
  // cookie) y el perfil se corrige en el próximo inicio de sesión: no vale
  // la pena romper la página por esto.
  try {
    const sesion = await obtenerSesion();
    if (sesion) {
      await guardarIdiomaDelUsuario(sesion.user.id, idioma);
    }
  } catch (error) {
    console.warn("[idioma] no se pudo guardar en el perfil:", error);
  }
}
