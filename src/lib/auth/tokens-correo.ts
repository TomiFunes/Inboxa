import "server-only";
import { obtenerAuth } from "@/lib/auth/auth";
import { incluyePermisoGmail } from "@/lib/auth/permisos";
import { ErrorDeConexionCorreo } from "@/lib/correo/tipos";
import { obtenerDb } from "@/lib/db";

/** Renovar el token un poco antes de que venza, para no usarlo justo al límite. */
const MARGEN_MS = 60_000;

async function cuentaDeGoogle(usuarioId: string) {
  return obtenerDb().cuenta.findFirst({
    where: { userId: usuarioId, providerId: "google" },
    select: { id: true, scope: true },
  });
}

/** ¿El usuario autorizó a Inboxa a leer su Gmail? */
export async function tieneGmailConectado(usuarioId: string): Promise<boolean> {
  return incluyePermisoGmail((await cuentaDeGoogle(usuarioId))?.scope);
}

/**
 * Devuelve una función que entrega un access token de Gmail vigente para el
 * usuario. Es lo que recibe GmailConnector como `obtenerToken`.
 *
 * Guarda el token en memoria mientras sigue vigente: así, listar 10 mails no
 * consulta la base (y descifra el token) 11 veces. Cuando está por vencer,
 * Better Auth lo renueva con el refresh token y guarda el nuevo, cifrado.
 */
export function proveedorDeTokenGmail(usuarioId: string): () => Promise<string> {
  let token: string | undefined;
  let venceEn = 0;

  return async () => {
    if (token && Date.now() < venceEn - MARGEN_MS) return token;

    const cuenta = await cuentaDeGoogle(usuarioId);
    if (!cuenta || !incluyePermisoGmail(cuenta.scope)) {
      throw new ErrorDeConexionCorreo("El usuario no conectó su Gmail.");
    }
    try {
      const respuesta = await obtenerAuth().api.getAccessToken({
        body: { accountId: cuenta.id, userId: usuarioId },
      });
      token = respuesta.accessToken;
      // Si Google no informa vencimiento, lo usamos una sola vez.
      venceEn = respuesta.accessTokenExpiresAt?.getTime() ?? 0;
      return token;
    } catch (error) {
      // Típicamente: el usuario revocó el acceso desde su cuenta de Google.
      throw new ErrorDeConexionCorreo(
        "No se pudo renovar el acceso a Gmail. Hay que volver a conectarlo.",
        { cause: error },
      );
    }
  };
}
