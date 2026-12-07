import type { Idioma } from "@/lib/idioma/idiomas";
import type { MailParaIA } from "./preparar-mail";

export type Confianza = "alta" | "media" | "baja";

/** Lo que decide la IA sobre un mail. */
export type Clasificacion = {
  /** Clave de la carpeta, o null si no se pudo clasificar (cuenta como dudoso). */
  carpeta: string | null;
  confianza: Confianza;
  /** Una línea con lo que pide el mail, en el idioma del perfil; vacía si no pide nada. */
  quePide: string;
  /** El plazo, solo si el mail lo menciona. */
  plazo: string | null;
};

/** Lo que la IA necesita saber de cada carpeta. Sin el nombre: decide por clave. */
export type CarpetaParaIA = { clave: string; descripcion: string };

export interface Clasificador {
  /** `idioma` es el idioma en el que se escriben `quePide` y `plazo`. */
  clasificar(
    mail: MailParaIA,
    carpetas: CarpetaParaIA[],
    idioma: Idioma,
  ): Promise<Clasificacion>;
}

/**
 * La IA no está bien configurada: falta el modelo, o la API key falta, es
 * inválida o no tiene permiso. Reintentar no sirve: hay que arreglar el
 * servidor, así que la corrida se corta en vez de fallar mail por mail.
 */
export class ErrorDeConfiguracionIA extends Error {
  constructor(mensaje: string, options?: ErrorOptions) {
    super(mensaje, options);
    this.name = "ErrorDeConfiguracionIA";
  }
}

/** Clasificador de mentira para testear el núcleo sin llamar a la IA. */
export class ClasificadorFalso implements Clasificador {
  readonly llamadas: MailParaIA[] = [];
  readonly idiomas: Idioma[] = [];

  constructor(
    private readonly responder: (
      mail: MailParaIA,
    ) => Clasificacion | Promise<Clasificacion>,
  ) {}

  async clasificar(mail: MailParaIA, _carpetas: CarpetaParaIA[], idioma: Idioma) {
    this.llamadas.push(mail);
    this.idiomas.push(idioma);
    return this.responder(mail);
  }
}
