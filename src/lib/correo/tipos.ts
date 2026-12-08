// Contrato común para cualquier proveedor de correo (Gmail hoy, Outlook después).
// El núcleo de Inboxa (IA, scheduler, UI) solo conoce estos tipos: nunca
// importa nada específico de un proveedor.

/** Un mail, ya normalizado: igual venga de Gmail o de Outlook. */
export type Mail = {
  /** ID del mail en el proveedor. */
  id: string;
  /** ID de la conversación a la que pertenece. */
  hiloId: string;
  /** Remitente tal como viene en el encabezado, p. ej. `Ana <ana@empresa.com>`. */
  de: string;
  asunto: string;
  fecha: Date;
  /** Fragmento corto que da el proveedor, útil para listados. */
  extracto: string;
  /** Cuerpo en texto plano (si el mail solo tenía HTML, sin etiquetas). */
  cuerpoTexto: string;
  /** IDs de las carpetas en las que está el mail. */
  carpetas: string[];
  /** Enlace para abrir la conversación en el proveedor; lo arma el conector. */
  enlace: string;
};

/** Un mail que Inboxa deja en la bandeja del propio usuario (nunca se envía). */
export type MailParaInsertar = {
  asunto: string;
  texto: string;
  html: string;
  /** Carpeta que se le pone además de la bandeja de entrada. */
  carpetaId: string;
};

export type Carpeta = {
  id: string;
  nombre: string;
};

export type OpcionesListado = {
  /** Máximo de mails a devolver (los más recientes primero). */
  limite?: number;
  /**
   * También los que ya no están en la bandeja de entrada (archivados o
   * movidos a una carpeta). Nunca los enviados, borradores, spam ni papelera.
   */
  incluirArchivados?: boolean;
};

export interface MailConnector {
  /** Mails de la bandeja de entrada recibidos desde `desde`, más recientes primero. */
  listarMailsDesde(desde: Date, opciones?: OpcionesListado): Promise<Mail[]>;
  /**
   * Pone la carpeta a TODOS los mensajes de la conversación y los saca de la
   * bandeja de entrada. Se trabaja por conversación porque así lo muestra el
   * proveedor: mover un solo mensaje dejaría el resto del hilo en la bandeja.
   */
  moverConversacionACarpeta(hiloId: string, carpetaId: string): Promise<void>;
  /** Pone la carpeta a la conversación sin sacarla de la bandeja de entrada. */
  marcarConversacionConCarpeta(hiloId: string, carpetaId: string): Promise<void>;
  /**
   * Garantiza que exista la carpeta y que se llame `nombre`:
   * 1. Si `id` existe en el proveedor, la renombra si hace falta (los mails
   *    que ya tenía siguen en ella) y la devuelve. Si otra carpeta ya usa ese
   *    nombre, devuelve esa otra en vez de renombrar (no puede haber dos).
   * 2. Si no (`id` null o la carpeta fue borrada), devuelve la que tenga ese
   *    nombre, sin distinguir mayúsculas.
   * 3. Si tampoco existe, la crea.
   */
  asegurarCarpeta(carpeta: { id: string | null; nombre: string }): Promise<Carpeta>;
  /**
   * Deja un mail sin leer en la bandeja de entrada del usuario, con la carpeta
   * puesta. Lo INSERTA en su buzón: nunca lo envía. Devuelve su id.
   */
  insertarEnBandeja(mail: MailParaInsertar): Promise<string>;
}

/**
 * El proveedor rechazó la conexión (token vencido sin renovación posible,
 * permiso revocado, API deshabilitada). La solución es que el usuario
 * vuelva a conectar su correo; reintentar no sirve.
 */
export class ErrorDeConexionCorreo extends Error {
  constructor(mensaje: string, options?: ErrorOptions) {
    super(mensaje, options);
    this.name = "ErrorDeConexionCorreo";
  }
}
