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
};

export type Carpeta = {
  id: string;
  nombre: string;
};

export type OpcionesListado = {
  /** Máximo de mails a devolver (los más recientes primero). */
  limite?: number;
};

export interface MailConnector {
  /** Mails de la bandeja de entrada recibidos desde `desde`, más recientes primero. */
  listarMailsDesde(desde: Date, opciones?: OpcionesListado): Promise<Mail[]>;
  /** Saca el mail de la bandeja de entrada y lo deja en la carpeta. */
  moverACarpeta(mailId: string, carpetaId: string): Promise<void>;
  /** Crea la carpeta; si ya existe una con ese nombre, devuelve esa. */
  crearCarpeta(nombre: string): Promise<Carpeta>;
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
