// Permisos de Google que pide Inboxa además del login.
// Sin "server-only": lo usan el botón (navegador) y el servidor.

/**
 * Leer, etiquetar y mover mails. No permite enviar ni borrar definitivamente:
 * es el permiso más chico que alcanza para clasificar el correo.
 */
export const PERMISO_GMAIL = "https://www.googleapis.com/auth/gmail.modify";

/** ¿La lista de permisos guardada (separada por comas o espacios) incluye Gmail? */
export function incluyePermisoGmail(scope: string | null | undefined): boolean {
  return (scope ?? "").split(/[\s,]+/).includes(PERMISO_GMAIL);
}
