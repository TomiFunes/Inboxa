// Contrato común para cualquier proveedor de correo (Gmail hoy, Outlook después).
// El núcleo de Inboxa (IA, scheduler, UI) solo conoce estos tipos: nunca
// importa nada específico de un proveedor.

/** Un mail, ya normalizado: igual venga de Gmail o de Outlook. */
export type Mail = {
  /** ID del mail en el proveedor. */
  id: string;
  /** ID de la conversación a la que pertenece. */
  threadId: string;
  /** Remitente tal como viene en el encabezado, p. ej. `Ana <ana@empresa.com>`. */
  from: string;
  subject: string;
  date: Date;
  /** Fragmento corto que da el proveedor, útil para listados. */
  snippet: string;
  /** Cuerpo en texto plano (si el mail solo tenía HTML, sin etiquetas). */
  bodyText: string;
  /** IDs de las carpetas en las que está el mail. */
  folders: string[];
  /** Enlace para abrir la conversación en el proveedor; lo arma el conector. */
  link: string;
};

/** Un mail que Inboxa deja en la bandeja del propio usuario (nunca se envía). */
export type MailToInsert = {
  subject: string;
  text: string;
  html: string;
  /** Carpeta que se le pone además de la bandeja de entrada. */
  folderId: string;
};

export type Folder = {
  id: string;
  name: string;
};

export type ListOptions = {
  /** Máximo de mails a devolver (los más recientes primero). */
  limit?: number;
  /**
   * También los que ya no están en la bandeja de entrada (archivados o
   * movidos a una carpeta). Nunca los enviados, borradores, spam ni papelera.
   */
  includeArchived?: boolean;
};

export interface MailConnector {
  /** Mails de la bandeja de entrada recibidos desde `desde`, más recientes primero. */
  listMailsSince(since: Date, options?: ListOptions): Promise<Mail[]>;
  /**
   * Pone la carpeta a TODOS los mensajes de la conversación y los saca de la
   * bandeja de entrada. Se trabaja por conversación porque así lo muestra el
   * proveedor: mover un solo mensaje dejaría el resto del hilo en la bandeja.
   */
  moveThreadToFolder(threadId: string, folderId: string): Promise<void>;
  /** Pone la carpeta a la conversación sin sacarla de la bandeja de entrada. */
  tagThreadWithFolder(threadId: string, folderId: string): Promise<void>;
  /**
   * Garantiza que exista la carpeta y que se llame `nombre`:
   * 1. Si `id` existe en el proveedor, la renombra si hace falta (los mails
   *    que ya tenía siguen en ella) y la devuelve. Si otra carpeta ya usa ese
   *    nombre, devuelve esa otra en vez de renombrar (no puede haber dos).
   * 2. Si no (`id` null o la carpeta fue borrada), devuelve la que tenga ese
   *    nombre, sin distinguir mayúsculas.
   * 3. Si tampoco existe, la crea.
   */
  ensureFolder(folder: { id: string | null; name: string }): Promise<Folder>;
  /**
   * Deja un mail sin leer en la bandeja de entrada del usuario, con la carpeta
   * puesta. Lo INSERTA en su buzón: nunca lo envía. Devuelve su id.
   */
  insertIntoInbox(mail: MailToInsert): Promise<string>;
}

/**
 * El proveedor rechazó la conexión (token vencido sin renovación posible,
 * permiso revocado, API deshabilitada). La solución es que el usuario
 * vuelva a conectar su correo; reintentar no sirve.
 */
export class MailConnectionError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "MailConnectionError";
  }
}
